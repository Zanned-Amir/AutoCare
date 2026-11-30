# Angular build served by unprivileged nginx on :8080. /api is routed to the API by Caddy, not here.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build -- --configuration production

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/autocare-web/browser /usr/share/nginx/html
EXPOSE 8080
