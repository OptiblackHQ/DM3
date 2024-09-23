FROM node:14.15.3
EXPOSE 8080
copy . .
run npm ci
cmd npm run prod
