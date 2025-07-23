#!/bin/bash

# ScreenRec Pro - Automated Permission Granting Script
# This script handles the one-time setup of macOS permissions

echo "🚀 ScreenRec Pro - Permission Setup"
echo "=================================="

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if we're on macOS
if [[ "$OSTYPE" != "darwin"* ]]; then
    echo -e "${RED}❌ This script is only for macOS${NC}"
    exit 1
fi

# Step 1: Clean any previous builds
echo -e "${YELLOW}🧹 Cleaning previous builds...${NC}"
rm -rf out/ .webpack/ 2>/dev/null || true

# Step 2: Build unsigned version for permission granting
echo -e "${YELLOW}🔨 Building unsigned app for permission setup...${NC}"
if ! SKIP_SIGNING=true BUILD_TYPE=unsigned npm run build:unsigned; then
    echo -e "${RED}❌ Build failed. Cannot proceed with permission setup.${NC}"
    exit 1
fi

# Step 3: Find the built app
APP_PATH=$(find out -name "screenrec-pro.app" -type d | head -1)
if [ -z "$APP_PATH" ]; then
    echo -e "${RED}❌ Could not find built app. Build may have failed.${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Found app at: $APP_PATH${NC}"

# Step 4: Check current permission status
echo -e "${YELLOW}🔍 Checking current permission status...${NC}"

# Function to check TCC database for permissions
check_permission() {
    local service=$1
    local bundle_id="com.screenrecpro.app"
    
    # Query TCC database (requires Full Disk Access or user interaction)
    local status=$(sqlite3 ~/Library/Application\ Support/com.apple.TCC/TCC.db "SELECT allowed FROM access WHERE service='$service' AND client='$bundle_id';" 2>/dev/null || echo "unknown")
    
    if [ "$status" = "1" ]; then
        echo -e "   $service: ${GREEN}✅ Granted${NC}"
        return 0
    elif [ "$status" = "0" ]; then
        echo -e "   $service: ${RED}❌ Denied${NC}"
        return 1
    else
        echo -e "   $service: ${YELLOW}❓ Unknown/Not Set${NC}"
        return 1
    fi
}

# Check permissions (this may fail if we don't have Full Disk Access)
echo "Current permission status:"
check_permission "kTCCServiceCamera" || NEEDS_CAMERA=true
check_permission "kTCCServiceMicrophone" || NEEDS_MIC=true
check_permission "kTCCServiceScreenCapture" || NEEDS_SCREEN=true

# Step 5: Open app to trigger permission dialogs
echo ""
echo -e "${YELLOW}🔑 Opening app to grant permissions...${NC}"
echo "When the app opens:"
echo "1. 📹 Grant Camera permission when prompted"
echo "2. 🎤 Grant Microphone permission when prompted"  
echo "3. 🖥️ For Screen Recording: Go to System Preferences > Privacy & Security > Screen Recording"
echo "4. ✅ Check the box next to 'screenrec-pro'"
echo "5. 🔄 Restart the app if needed"
echo ""
echo "Press ENTER when you've granted all permissions..."

# Open the app
open "$APP_PATH"

# Wait for user confirmation
read -p "Have you granted all permissions? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${YELLOW}⚠️ Permissions not confirmed. You can run this script again later.${NC}"
    exit 1
fi

# Step 6: Verify permissions were granted
echo -e "${YELLOW}🔍 Verifying permissions...${NC}"
sleep 2  # Give system time to update TCC database

echo "Updated permission status:"
CAMERA_OK=true
MIC_OK=true  
SCREEN_OK=true

check_permission "kTCCServiceCamera" || CAMERA_OK=false
check_permission "kTCCServiceMicrophone" || MIC_OK=false
check_permission "kTCCServiceScreenCapture" || SCREEN_OK=false

# Step 7: Final status and next steps
echo ""
if [ "$CAMERA_OK" = true ] && [ "$MIC_OK" = true ] && [ "$SCREEN_OK" = true ]; then
    echo -e "${GREEN}🎉 All permissions granted successfully!${NC}"
    echo ""
    echo "✅ Setup complete. You can now use:"
    echo "   • npm run dev          - For daily development"
    echo "   • npm run build:adhoc  - For distribution builds"
    echo ""
    echo "📝 Permissions will persist across builds with the same bundle ID."
else
    echo -e "${YELLOW}⚠️ Some permissions may still need attention:${NC}"
    
    if [ "$SCREEN_OK" = false ]; then
        echo -e "${RED}   📺 Screen Recording: Go to System Preferences > Privacy & Security > Screen Recording${NC}"
    fi
    
    echo ""
    echo "You can verify permissions later with: npm run status"
fi

# Step 8: Cleanup temporary build
echo -e "${YELLOW}🧹 Cleaning up temporary build...${NC}"
rm -rf out/ 2>/dev/null || true

echo -e "${GREEN}✅ Permission setup completed!${NC}"