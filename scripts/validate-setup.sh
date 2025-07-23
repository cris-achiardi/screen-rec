#!/bin/bash

# ScreenRec Pro - Setup Validation Script
# Checks the health of the development environment and permissions

echo "🔍 ScreenRec Pro - System Status"
echo "================================"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Success/failure counters
CHECKS_PASSED=0
CHECKS_FAILED=0
TOTAL_CHECKS=0

# Helper function for status checks  
check_status() {
    local description=$1
    local command=$2
    local success_msg=$3
    local failure_msg=$4
    
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    echo -n "  $description... "
    
    if eval $command >/dev/null 2>&1; then
        echo -e "${GREEN}✅ $success_msg${NC}"
        CHECKS_PASSED=$((CHECKS_PASSED + 1))
        return 0
    else
        echo -e "${RED}❌ $failure_msg${NC}"
        CHECKS_FAILED=$((CHECKS_FAILED + 1))
        return 1
    fi
}

# Check file existence
check_file() {
    local file=$1
    local description=$2
    
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    echo -n "  $description... "
    
    if [ -f "$file" ]; then
        echo -e "${GREEN}✅ Found${NC}"
        CHECKS_PASSED=$((CHECKS_PASSED + 1))
        return 0
    else
        echo -e "${RED}❌ Missing${NC}"
        CHECKS_FAILED=$((CHECKS_FAILED + 1))
        return 1
    fi
}

# 1. Configuration Files
echo -e "${BLUE}📁 Configuration Files${NC}"
check_file "forge.config.ts" "Forge configuration"
check_file "package.json" "Package configuration"  
check_file "entitlements.plist" "Production entitlements"
check_file "entitlements.dev.plist" "Development entitlements"
echo ""

# 2. Build Scripts
echo -e "${BLUE}📜 Build Scripts${NC}"
check_file "scripts/sign-app.sh" "App signing script"
check_file "scripts/grant-permissions.sh" "Permission granting script"

# Check script permissions
TOTAL_CHECKS=$((TOTAL_CHECKS + 2))
if [ -x "scripts/grant-permissions.sh" ]; then
    echo -e "  Grant permissions script executable... ${GREEN}✅ Executable${NC}"
    CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
    echo -e "  Grant permissions script executable... ${RED}❌ Not executable${NC}"
    echo -e "    ${YELLOW}Fix: chmod +x scripts/grant-permissions.sh${NC}"
    CHECKS_FAILED=$((CHECKS_FAILED + 1))
fi

if [ -x "scripts/sign-app.sh" ]; then
    echo -e "  Sign app script executable... ${GREEN}✅ Executable${NC}"
    CHECKS_PASSED=$((CHECKS_PASSED + 1))
else
    echo -e "  Sign app script executable... ${RED}❌ Not executable${NC}"
    echo -e "    ${YELLOW}Fix: chmod +x scripts/sign-app.sh${NC}"
    CHECKS_FAILED=$((CHECKS_FAILED + 1))
fi
echo ""

# 3. Node.js Environment
echo -e "${BLUE}⚙️ Development Environment${NC}"
check_status "Node.js installation" "command -v node" "$(node --version)" "Not found"
check_status "npm installation" "command -v npm" "$(npm --version)" "Not found"
check_status "Dependencies installed" "[ -d node_modules ]" "node_modules exists" "Run 'npm install'"
echo ""

# 4. macOS Permissions Status
echo -e "${BLUE}🔐 macOS Permissions${NC}"

# Function to check TCC permissions
check_permission() {
    local service=$1
    local name=$2
    local bundle_id="com.screenrecpro.app"
    
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    echo -n "  $name permission... "
    
    # Try to query TCC database
    local status=$(sqlite3 ~/Library/Application\ Support/com.apple.TCC/TCC.db "SELECT allowed FROM access WHERE service='$service' AND client='$bundle_id';" 2>/dev/null || echo "unknown")
    
    if [ "$status" = "1" ]; then
        echo -e "${GREEN}✅ Granted${NC}"
        CHECKS_PASSED=$((CHECKS_PASSED + 1))
        return 0
    elif [ "$status" = "0" ]; then
        echo -e "${RED}❌ Denied${NC}"
        CHECKS_FAILED=$((CHECKS_FAILED + 1))
        return 1
    else
        echo -e "${YELLOW}❓ Unknown/Not Set${NC}"
        CHECKS_FAILED=$((CHECKS_FAILED + 1))
        return 1
    fi
}

# Check each permission
check_permission "kTCCServiceCamera" "Camera"
check_permission "kTCCServiceMicrophone" "Microphone" 
check_permission "kTCCServiceScreenCapture" "Screen Recording"
echo ""

# 5. Build Environment Test
echo -e "${BLUE}🔧 Build System${NC}"
check_status "TypeScript compilation" "npx tsc --noEmit" "TypeScript OK" "TypeScript errors"
echo ""

# 6. Package.json Scripts Validation
echo -e "${BLUE}📦 NPM Scripts${NC}"
REQUIRED_SCRIPTS=("dev" "build:unsigned" "build:adhoc" "setup:permissions" "status")

for script in "${REQUIRED_SCRIPTS[@]}"; do
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    echo -n "  $script script... "
    
    if npm run $script --silent --dry-run >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Available${NC}"
        CHECKS_PASSED=$((CHECKS_PASSED + 1))
    else
        echo -e "${RED}❌ Missing or invalid${NC}"
        CHECKS_FAILED=$((CHECKS_FAILED + 1))
    fi
done
echo ""

# 7. Environment Variables
echo -e "${BLUE}🌍 Environment${NC}"
echo "  Current environment settings:"
echo "    NODE_ENV: ${NODE_ENV:-"(not set)"}"
echo "    ELECTRON_IS_DEV: ${ELECTRON_IS_DEV:-"(not set)"}"
echo "    BUILD_TYPE: ${BUILD_TYPE:-"(not set)"}"
echo "    SKIP_SIGNING: ${SKIP_SIGNING:-"(not set)"}"
echo ""

# 8. System Information
echo -e "${BLUE}💻 System Information${NC}"
echo "  macOS Version: $(sw_vers -productVersion)"
echo "  Architecture: $(uname -m)"
echo "  Node.js: $(node --version 2>/dev/null || echo 'Not found')"
echo "  npm: $(npm --version 2>/dev/null || echo 'Not found')"
echo ""

# Final Summary
echo -e "${BLUE}📊 Summary${NC}"
echo "================================"
echo "  Total checks: $TOTAL_CHECKS"
echo -e "  Passed: ${GREEN}$CHECKS_PASSED${NC}"
echo -e "  Failed: ${RED}$CHECKS_FAILED${NC}"

if [ $CHECKS_FAILED -eq 0 ]; then
    echo ""
    echo -e "${GREEN}🎉 All systems operational!${NC}"
    echo "You can safely use:"
    echo "  • npm run dev          - Daily development"  
    echo "  • npm run build:adhoc  - Distribution builds"
    exit 0
else
    echo ""
    echo -e "${YELLOW}⚠️  Some issues detected.${NC}"
    echo ""
    echo "Common fixes:"
    echo "  • Missing permissions: npm run setup:permissions"
    echo "  • Missing dependencies: npm install"
    echo "  • Script permissions: chmod +x scripts/*.sh"
    echo "  • TypeScript errors: Check your code and run npm run lint"
    exit 1
fi