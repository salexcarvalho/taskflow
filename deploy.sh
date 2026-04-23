#!/bin/bash

# TaskFlow Deployment Orchestration Script
# Manages the complete deployment workflow for separated backend/frontend containers

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
TASKFLOW_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NETWORK_NAME="taskflow-network"
BACKEND_PORT=${BACKEND_PORT:-8090}
FRONTEND_PORT=${FRONTEND_PORT:-3200}
DB_PORT=${DB_PORT:-5432}

# Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

check_docker() {
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose is not installed"
        exit 1
    fi
    
    log_success "Docker and Docker Compose are installed"
}

create_network() {
    log_info "Creating shared network: $NETWORK_NAME"
    
    if docker network inspect "$NETWORK_NAME" &> /dev/null; then
        log_warning "Network $NETWORK_NAME already exists"
    else
        docker network create --driver bridge "$NETWORK_NAME"
        log_success "Network $NETWORK_NAME created"
    fi
}

check_network() {
    if docker network inspect "$NETWORK_NAME" &> /dev/null; then
        log_success "Network $NETWORK_NAME exists"
        return 0
    else
        log_error "Network $NETWORK_NAME does not exist"
        return 1
    fi
}

start_backend() {
    log_info "Starting backend services..."
    
    cd "$TASKFLOW_ROOT/backend"
    
    if [ ! -f ".env" ]; then
        log_warning "backend/.env not found. Creating from defaults..."
        cat > .env << 'EOF'
DATABASE_URL=postgresql+psycopg://taskflow:taskflow@postgres:5432/taskflow
SECRET_KEY=dev-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
REFRESH_TOKEN_EXPIRE_DAYS=7
BACKEND_CORS_ORIGINS=http://localhost:3200,http://127.0.0.1:3200,http://localhost:5173
STRIPE_SECRET_KEY=sk_test_dev
STRIPE_PUBLISHABLE_KEY=pk_test_dev
EOF
        log_warning "Created default backend/.env - update with your values"
    fi
    
    docker-compose up -d
    log_success "Backend services started"
    
    # Wait for PostgreSQL to be ready
    log_info "Waiting for PostgreSQL to be ready..."
    for i in {1..30}; do
        if docker exec taskflow-postgres pg_isready -U taskflow &> /dev/null; then
            log_success "PostgreSQL is ready"
            break
        fi
        if [ $i -eq 30 ]; then
            log_error "PostgreSQL failed to start"
            return 1
        fi
        sleep 1
    done
    
    # Wait for FastAPI to be ready
    log_info "Waiting for FastAPI backend to be ready..."
    for i in {1..30}; do
        if curl -s http://localhost:$BACKEND_PORT/health &> /dev/null; then
            log_success "FastAPI backend is ready"
            return 0
        fi
        if [ $i -eq 30 ]; then
            log_error "FastAPI backend failed to start"
            return 1
        fi
        sleep 1
    done
}

start_frontend() {
    log_info "Starting frontend services..."
    
    cd "$TASKFLOW_ROOT/frontend"
    
    if [ ! -f ".env" ]; then
        log_warning "frontend/.env not found. Creating from defaults..."
        cat > .env << 'EOF'
VITE_API_URL=http://localhost:8090/api/v1
EOF
        log_warning "Created default frontend/.env"
    fi
    
    docker-compose up -d
    log_success "Frontend services started"
    
    # Wait for Vite to be ready
    log_info "Waiting for Vite frontend to be ready..."
    for i in {1..30}; do
        if curl -s http://localhost:$FRONTEND_PORT &> /dev/null; then
            log_success "Vite frontend is ready"
            return 0
        fi
        if [ $i -eq 30 ]; then
            log_error "Vite frontend failed to start"
            return 1
        fi
        sleep 1
    done
}

stop_services() {
    log_info "Stopping all services..."
    
    if [ -d "$TASKFLOW_ROOT/frontend" ]; then
        cd "$TASKFLOW_ROOT/frontend"
        docker-compose down 2>/dev/null || true
    fi
    
    if [ -d "$TASKFLOW_ROOT/backend" ]; then
        cd "$TASKFLOW_ROOT/backend"
        docker-compose down 2>/dev/null || true
    fi
    
    log_success "All services stopped"
}

stop_network() {
    log_info "Removing network: $NETWORK_NAME"
    docker network rm "$NETWORK_NAME" 2>/dev/null || log_warning "Could not remove network (containers might still be using it)"
}

show_status() {
    log_info "TaskFlow Deployment Status"
    echo ""
    
    # Check network
    if check_network; then
        echo -e "  Network: ${GREEN}✓${NC} taskflow-network"
    else
        echo -e "  Network: ${RED}✗${NC} taskflow-network"
    fi
    
    # Check PostgreSQL
    if docker ps --filter "name=taskflow-postgres" --format "{{.State}}" 2>/dev/null | grep -q "running"; then
        echo -e "  Database: ${GREEN}✓${NC} taskflow-postgres (port $DB_PORT)"
    else
        echo -e "  Database: ${RED}✗${NC} taskflow-postgres"
    fi
    
    # Check Backend
    if docker ps --filter "name=taskflow-backend" --format "{{.State}}" 2>/dev/null | grep -q "running"; then
        echo -e "  Backend:  ${GREEN}✓${NC} taskflow-backend (port $BACKEND_PORT)"
    else
        echo -e "  Backend:  ${RED}✗${NC} taskflow-backend"
    fi
    
    # Check Frontend
    if docker ps --filter "name=taskflow-frontend" --format "{{.State}}" 2>/dev/null | grep -q "running"; then
        echo -e "  Frontend: ${GREEN}✓${NC} taskflow-frontend (port $FRONTEND_PORT)"
    else
        echo -e "  Frontend: ${RED}✗${NC} taskflow-frontend"
    fi
    
    echo ""
    log_success "Access frontend at: http://localhost:$FRONTEND_PORT"
}

show_help() {
    cat << 'EOF'
TaskFlow Deployment Orchestrator

Usage: ./deploy.sh [COMMAND]

Commands:
  start       Start all services (network, backend, frontend)
  stop        Stop all services
  restart     Restart all services
  status      Show deployment status
  logs-backend  Show backend logs (follow mode)
  logs-frontend Show frontend logs (follow mode)
  shell-backend Access backend container shell
  shell-frontend Access frontend container shell
  help        Show this help message

Examples:
  ./deploy.sh start           # Deploy everything
  ./deploy.sh stop            # Stop everything
  ./deploy.sh status          # Check status
  ./deploy.sh logs-backend    # Watch backend logs

EOF
}

# Main command handling
case "${1:-help}" in
    start)
        check_docker
        create_network
        start_backend || exit 1
        start_frontend || exit 1
        echo ""
        show_status
        echo ""
        log_success "TaskFlow deployment complete!"
        echo "  Frontend: http://localhost:$FRONTEND_PORT"
        echo "  Backend API: http://localhost:$BACKEND_PORT/api/v1"
        echo "  API Docs: http://localhost:$BACKEND_PORT/docs"
        ;;
    
    stop)
        stop_services
        ;;
    
    restart)
        stop_services
        sleep 2
        check_docker
        create_network
        start_backend || exit 1
        start_frontend || exit 1
        show_status
        ;;
    
    status)
        show_status
        ;;
    
    logs-backend)
        cd "$TASKFLOW_ROOT/backend"
        docker-compose logs -f backend
        ;;
    
    logs-frontend)
        cd "$TASKFLOW_ROOT/frontend"
        docker-compose logs -f frontend
        ;;
    
    shell-backend)
        docker exec -it taskflow-backend bash
        ;;
    
    shell-frontend)
        docker exec -it taskflow-frontend sh
        ;;
    
    help|--help|-h)
        show_help
        ;;
    
    *)
        log_error "Unknown command: $1"
        echo ""
        show_help
        exit 1
        ;;
esac
