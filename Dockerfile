# OpenSTT - self-host the static studio.
#   docker build -t openstt .
#   docker run --rm -p 8080:80 openstt
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 80
