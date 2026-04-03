FROM golang:1.25.0-bookworm

WORKDIR /app

# Copy go.mod and go.sum, then download dependencies
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY app ./app

# Copy templates directory for document generation
COPY internal ./internal

# Run go mod tidy to ensure all dependencies are resolved
RUN go mod tidy

# Install swag for Swagger documentation generation (optional)
RUN go install github.com/swaggo/swag/cmd/swag@latest || true

# Build application
RUN go build -o ./app/build/main ./app/cmd/main

CMD ["./app/build/main"]

