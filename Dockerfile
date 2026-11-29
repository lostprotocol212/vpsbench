FROM node:22-alpine AS runtime
WORKDIR /app
COPY package.json LICENSE README.md server.json ./
COPY bin ./bin
COPY src ./src
COPY types ./types
COPY skills ./skills
RUN addgroup -S vpsbench && adduser -S vpsbench -G vpsbench && chmod +x bin/vpsbench.mjs
USER vpsbench
ENTRYPOINT ["node", "/app/bin/vpsbench.mjs"]
CMD ["--quick", "--offline"]
