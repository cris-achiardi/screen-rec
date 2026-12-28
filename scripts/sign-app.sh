#!/bin/bash

# Post-build script to sign the app with entitlements and consistent identity
echo "🔐 Signing app with entitlements..."

APP_PATH="out/screenrec-pro-darwin-arm64/screenrec-pro.app"
ENTITLEMENTS_PATH="entitlements.mac.plist"

if [ -d "$APP_PATH" ]; then
    # Remove old signature first to ensure clean signing
    echo "🧹 Removing existing signature..."
    codesign --remove-signature "$APP_PATH" 2>/dev/null || true
    
    # Sign with consistent identity and bundle identifier
    # The entitlements disable library validation because ad-hoc signatures have no Team ID: with the
    # hardened runtime the app could not load its own Electron Framework. Drop that entitlement when
    # signing with a Developer ID certificate.
    echo "✍️ Applying new signature..."
    codesign --force --deep --sign - \
        --options runtime \
        --identifier "com.cristian-morales.screenrec-pro" \
        --entitlements "$ENTITLEMENTS_PATH" \
        "$APP_PATH"
    
    # Verify the signature
    echo "🔍 Verifying signature..."
    codesign --verify --verbose "$APP_PATH" || exit 1
    if ! codesign -d --verbose "$APP_PATH" 2>&1 | grep -q "flags=.*runtime"; then
        echo "❌ Hardened runtime is not enabled on $APP_PATH"
        exit 1
    fi
    
    echo "✅ App signed successfully with entitlements"
else
    echo "❌ App not found at $APP_PATH"
    exit 1
fi