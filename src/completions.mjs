export function generateCompletion(shell) {
  const s = String(shell || '').toLowerCase();
  const flags = '--quick --json --share --price --offline --save --baseline --no-color --mcp --version --help completion';
  if (s === 'bash') return '_vpsbench_completions() {\n  local cur="${COMP_WORDS[COMP_CWORD]}"\n  COMPREPLY=( $(compgen -W "' + flags + '" -f -- "$cur") )\n}\ncomplete -F _vpsbench_completions vpsbench\n';
  if (s === 'zsh') return '#compdef vpsbench\n_arguments "*:options:(' + flags + ')"\n';
  if (s === 'fish') return 'complete -c vpsbench -f\ncomplete -c vpsbench -l quick -d "Fast ~1s pass"\ncomplete -c vpsbench -l json -d "Emit JSON"\ncomplete -c vpsbench -l share -d "Emit Markdown table"\ncomplete -c vpsbench -l mcp -d "Run stdio MCP server"\n';
  if (s === 'pwsh' || s === 'powershell') return 'Register-ArgumentCompleter -Native -CommandName vpsbench -ScriptBlock {\n  param($wordToComplete)\n  @(\'completion\',\'--quick\',\'--json\',\'--share\',\'--price\',\'--offline\',\'--save\',\'--baseline\',\'--no-color\',\'--mcp\',\'--help\') | Where-Object { $_ -like "$wordToComplete*" } | ForEach-Object { [System.Management.Automation.CompletionResult]::new($_, $_, \'ParameterValue\', $_) }\n}\n';
  throw new Error('Unsupported shell "' + shell + '". Choose bash, zsh, fish, or pwsh.');
}
