# Stage 1: build
FROM golang:1.23-alpine AS build
WORKDIR /app
RUN apk add --no-cache git
COPY go.mod ./
COPY . .
# resolve deps (generates go.sum) and build a static binary
RUN go mod tidy && CGO_ENABLED=0 GOOS=linux go build -trimpath -o /trainer ./

# Stage 2: runtime
FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /
COPY --from=build /trainer /trainer
EXPOSE 8080
ENTRYPOINT ["/trainer"]
