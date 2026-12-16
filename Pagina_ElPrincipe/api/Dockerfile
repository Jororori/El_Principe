FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json ./api/package.json
COPY web/package.json ./web/package.json
RUN npm ci --workspace=@el-principe/api --omit=dev
COPY api ./api
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace=@el-principe/api"]
