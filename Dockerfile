FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG SITE=https://arcsteadstudio.com
ARG PUBLIC_FORM_ENDPOINT=/api/contact
ENV SITE=$SITE PUBLIC_FORM_ENDPOINT=$PUBLIC_FORM_ENDPOINT
RUN npm run build

FROM node:22-alpine AS mail
WORKDIR /opt/mail
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/mail.mjs server/template.mjs ./
# Node itself and the libraries it needs, to run inside the nginx image below.
RUN mkdir bin lib && cp /usr/local/bin/node bin/ && cp /usr/lib/libstdc++.so.6 /usr/lib/libgcc_s.so.1 lib/

# nginx serves the site and passes /api/contact to the mailer, which needs GMAIL_APP_PASSWORD at run time.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=mail /opt/mail /opt/mail
COPY server/40-mail.sh /docker-entrypoint.d/40-mail.sh
RUN chmod 755 /docker-entrypoint.d/40-mail.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
