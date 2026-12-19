FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG SITE=https://arcsteadstudio.com
ARG PUBLIC_FORM_ENDPOINT=
ENV SITE=$SITE PUBLIC_FORM_ENDPOINT=$PUBLIC_FORM_ENDPOINT
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
