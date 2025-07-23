#!/bin/bash

# Post-build script to sign the app with entitlements
echo "🔐 Signing app with entitlements..."

APP_PATH="out/screenrec-pro-darwin-arm64/screenrec-pro.app"
ENTITLEMENTS_PATH="entitlements.mac.plist"

if [ -d "$APP_PATH" ]; then
    codesign --force --deep --sign - --entitlements "$ENTITLEMENTS_PATH" "$APP_PATH"
    echo "✅ App signed successfully with entitlements"
else
    echo "❌ App not found at $APP_PATH"
    exit 1
fi