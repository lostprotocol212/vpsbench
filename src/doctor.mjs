import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

async function safeExec(cmd, args, timeoutMs = 1500) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: timeoutMs });
    return { ok: true, output: `${stdout}\n${stderr}`.trim() };
  } catch (err) {
    return { ok: false, output: String(err?.stdout || err?.message || '') };
  }
}

export function parseSshdConfig(content) {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean);

  const findLast = (key) => {
    const lower = key.toLowerCase();
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const m = lines[i].match(/^(\S+)\s+(.+)$/);
      if (m && m[1].toLowerCase() === lower) {
        return m[2].trim().toLowerCase();
      }
    }
    return null;
  };

  return {
    permitRootLogin: findLast('PermitRootLogin') || 'default',
    passwordAuthentication: findLast('PasswordAuthentication') || 'default',
  };
}

/**
 * Performs read-only host hygiene checks (no mutations, zero credentials read).
 */
export async function auditHostPosture() {
  const checks = [];
  const platform = os.platform();

  // 1. Memory headroom check
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedPct = totalMem > 0 ? Math.round(((totalMem - freeMem) / totalMem) * 100) : 0;
  checks.push({
    id: 'memory-headroom',
    label: 'Memory Headroom',
    status: usedPct >= 90 ? 'warn' : 'pass',
    detail: `${usedPct}% allocated (${Math.round((freeMem / (1024 ** 3)) * 10) / 10} GB available)`,
  });

  if (platform !== 'linux') {
    checks.push({
      id: 'host-firewall',
      label: 'Linux Firewall / SSH Audit',
      status: 'info',
      detail: `Running on ${platform}; Linux sshd_config and UFW/Docker checks skipped`,
    });
    return checks;
  }

  // 2. Read-only /etc/ssh/sshd_config posture
  try {
    const sshd = await fs.readFile('/etc/ssh/sshd_config', 'utf8');
    const parsed = parseSshdConfig(sshd);
    const weakPassword = parsed.passwordAuthentication === 'yes' || parsed.passwordAuthentication === 'default';
    const weakRoot = parsed.permitRootLogin === 'yes';
    checks.push({
      id: 'ssh-hardening',
      label: 'SSH Authentication Posture',
      status: weakPassword || weakRoot ? 'warn' : 'pass',
      detail: `PermitRootLogin=${parsed.permitRootLogin}, PasswordAuthentication=${parsed.passwordAuthentication}`,
    });
  } catch {
    checks.push({
      id: 'ssh-hardening',
      label: 'SSH Authentication Posture',
      status: 'info',
      detail: 'Skipped (/etc/ssh/sshd_config unreadable without elevated permissions)',
    });
  }

  // 3. Firewall presence (UFW / nftables)
  const ufw = await safeExec('ufw', ['status']);
  const nft = ufw.ok ? { ok: false, output: '' } : await safeExec('nft', ['list', 'tables']);
  if (ufw.ok) {
    const active = /\bStatus:\s+active\b/i.test(ufw.output);
    checks.push({
      id: 'firewall',
      label: 'Host Firewall (UFW)',
      status: active ? 'pass' : 'warn',
      detail: active ? 'Active' : 'Inactive — inbound ports exposed directly to host socket bindings',
    });
  } else if (nft.ok) {
    const hasTables = nft.output.trim().length > 0;
    checks.push({
      id: 'firewall',
      label: 'Host Firewall (nftables)',
      status: hasTables ? 'pass' : 'warn',
      detail: hasTables ? 'nftables ruleset present' : 'Empty nftables ruleset',
    });
  } else {
    checks.push({
      id: 'firewall',
      label: 'Host Firewall',
      status: 'info',
      detail: 'Cannot inspect UFW/nftables from unprivileged user',
    });
  }

  // 4. Docker UFW bypass detection (docker ps published 0.0.0.0 bindings)
  const docker = await safeExec('docker', ['ps', '--format', '{{.Names}}|{{.Ports}}']);
  if (docker.ok && docker.output) {
    const exposed = docker.output
      .split(/\r?\n/)
      .filter((line) => /0\.0\.0\.0:\d+->/.test(line));
    checks.push({
      id: 'docker-ufw-bypass',
      label: 'Docker 0.0.0.0 Port Exposure',
      status: exposed.length > 0 ? 'warn' : 'pass',
      detail:
        exposed.length > 0
          ? `${exposed.length} container(s) publish 0.0.0.0 ports (note: Docker iptables rules bypass UFW by default)`
          : 'No containers bound to 0.0.0.0',
    });
  }

  return checks;
}
