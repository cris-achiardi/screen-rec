# Tamagui Integration Approach - Reusable Framework

**Version**: 1.0  
**Date**: August 13, 2025  
**Purpose**: Structured approach for integrating Tamagui Core + UI into any React/Electron project

---

## 🎯 **Three-Step Integration Framework**

This approach provides a systematic way to integrate Tamagui into any project while preserving existing design decisions and ensuring incremental validation at each step.

### **Philosophy**
1. **Foundation First**: Establish theming and core styling system
2. **Primitives Second**: Validate all base components work with your theme
3. **Custom Third**: Build project-specific variants and complex patterns
4. **Storybook Throughout**: Test and validate at every step

---

## 📋 **Step 1: Tamagui Core Foundation**

### **Duration**: 1 day
### **Goal**: Establish theming system and basic styling foundation

#### **Installation**
```bash
npm install @tamagui/core @tamagui/config
```

#### **Tasks**
- [ ] **1.1** Create `tamagui.config.ts` with base configuration
- [ ] **1.2** Setup TamaguiProvider in main app component
- [ ] **1.3** Map existing design tokens to Tamagui theme structure
- [ ] **1.4** Create project-specific theme (e.g., `myproject_dark`)
- [ ] **1.5** Test basic styling system works

#### **Token Mapping Strategy**
```typescript
// tamagui.config.ts
import { createTamagui } from '@tamagui/core'
import { config } from '@tamagui/config/v3'

// Map your existing design tokens to Tamagui structure
const projectConfig = createTamagui({
  ...config,
  themes: {
    ...config.themes,
    myproject_dark: {
      // Map your colors
      brand: '#your-brand-color',
      brandHover: '#your-brand-hover',
      background: '#your-background',
      color: '#your-text-color',
      // Add all your existing color tokens
    }
  },
  fonts: {
    ...config.fonts,
    myproject: {
      family: 'Your Font Family',
      size: {
        1: 12, 2: 14, 3: 16, 4: 18, // Map your font scales
      },
      weight: {
        300: '300', // light
        500: '500', // medium
        700: '700', // bold
      }
    }
  },
  space: {
    ...config.space,
    // Map your spacing tokens if different from defaults
  },
  radii: {
    ...config.radii,
    // Map your border radius tokens
  }
})

export default projectConfig
```

#### **Provider Setup**
```typescript
// App.tsx or main component
import { TamaguiProvider } from '@tamagui/core'
import config from './tamagui.config'

export default function App() {
  return (
    <TamaguiProvider config={config} defaultTheme="myproject_dark">
      {/* Your app content */}
    </TamaguiProvider>
  )
}
```

#### **Success Criteria**
- [ ] Basic Tamagui styling system operational
- [ ] Theme values correctly mapped from existing design tokens
- [ ] No console errors or warnings
- [ ] Theme switching works (if applicable)

---

## 📋 **Step 2: Tamagui UI Primitives**

### **Duration**: 2 days
### **Goal**: Validate all needed UI primitives work with your theme

#### **Installation**
```bash
npm install tamagui
npx storybook@latest init  # For testing and validation
```

#### **Core Primitives to Test**
Based on common UI patterns, focus on these components:
- `Button` - Primary interaction component
- `Switch` - Toggle controls
- `ListItem` - Navigation and settings (often 70-80% of interfaces)
- `Select` - Dropdown selections
- `Slider` - Value controls
- `Dialog` - Modal interactions
- `Sheet` - Slide-out panels
- `XStack` / `YStack` - Layout primitives

#### **Tasks**
- [ ] **2.1** Setup Storybook with TamaguiProvider
- [ ] **2.2** Create stories for each primitive component
- [ ] **2.3** Test primitives with your project theme
- [ ] **2.4** Verify components work in your target environment (Electron, React Native, etc.)
- [ ] **2.5** Document any theme adjustments needed

#### **Storybook Setup**
```typescript
// .storybook/preview.tsx
import { TamaguiProvider } from '@tamagui/core'
import config from '../tamagui.config'

export const decorators = [
  (Story) => (
    <TamaguiProvider config={config} defaultTheme="myproject_dark">
      <Story />
    </TamaguiProvider>
  ),
]
```

#### **Example Primitive Story**
```typescript
// stories/Button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from 'tamagui'

const meta: Meta<typeof Button> = {
  title: 'Primitives/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    children: 'Button',
  },
}

export const WithTheme: Story = {
  args: {
    children: 'Themed Button',
    theme: 'brand',
  },
}

export const AllSizes: Story = {
  render: () => (
    <YStack gap="$2">
      <Button size="$2">Small</Button>
      <Button size="$3">Medium</Button>
      <Button size="$4">Large</Button>
    </YStack>
  ),
}
```

#### **Success Criteria**
- [ ] All needed primitives render correctly with your theme
- [ ] Storybook shows all component variants
- [ ] Components work in target environment
- [ ] No styling conflicts or issues
- [ ] Performance is acceptable

---

## 📋 **Step 3: Custom Variants & Complex Components**

### **Duration**: 3-4 days
### **Goal**: Create project-specific variants and complex UI patterns

#### **Custom Variants Strategy**

Most projects need custom variants for:
1. **List Items** - Often 70-80% of interface (navigation, settings, device selection)
2. **Buttons** - Project-specific button styles and behaviors
3. **Complex Patterns** - Multi-component interactions

#### **Tasks**
- [ ] **3.1** Analyze your UI designs to identify component patterns
- [ ] **3.2** Create custom variants using `styled()` approach
- [ ] **3.3** Build complex UI patterns using primitives
- [ ] **3.4** Create comprehensive Storybook stories for custom components
- [ ] **3.5** Test all interactions and state changes

#### **Example: Custom ListItem Variants**
```typescript
// components/ProjectListItem.tsx
import { styled } from '@tamagui/core'
import { ListItem } from 'tamagui'

export const ProjectListItem = styled(ListItem, {
  variants: {
    type: {
      navigation: {
        padding: '$3',
        backgroundColor: 'transparent',
        hoverStyle: { backgroundColor: '$gray3' }
      },
      device: {
        padding: '$2 $3',
        borderRadius: '$3',
        variants: {
          active: {
            true: {
              backgroundColor: '$brand5',
              color: '$brand12'
            }
          }
        }
      },
      toggle: {
        padding: '$3',
        justifyContent: 'space-between'
      },
      selection: {
        padding: '$2 $3',
        pressStyle: { backgroundColor: '$brand2' }
      }
    }
  }
})

// Usage examples:
// <ProjectListItem type="navigation" title="Settings" />
// <ProjectListItem type="device" active title="Camera 1" />
// <ProjectListItem type="toggle" title="Feature" iconAfter={<Switch />} />
```

#### **Example: Custom Button Variants**
```typescript
// components/ProjectButton.tsx
export const ProjectButton = styled(Button, {
  variants: {
    intent: {
      record: {
        backgroundColor: '$red9',
        borderRadius: '$12', // Circular
        color: 'white',
        '&:hover': { backgroundColor: '$red10' }
      },
      stop: {
        backgroundColor: '$gray8',
        borderRadius: '$2', // Square
        color: 'white'
      },
      floating: {
        backgroundColor: '$surface',
        backdropFilter: 'blur(10px)',
        borderRadius: '$6',
        padding: '$1'
      }
    }
  }
})
```

#### **Complex UI Patterns**
```typescript
// patterns/SettingsPanel.tsx - Example complex pattern
import { Dialog, YStack, XStack } from 'tamagui'
import { ProjectListItem, ProjectButton } from '../components'

export function SettingsPanel({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content theme="myproject_dark">
        <YStack gap="$4" padding="$4">
          <ProjectListItem 
            type="toggle" 
            title="Feature 1"
            iconAfter={<Switch />} 
          />
          <ProjectListItem 
            type="device" 
            active
            title="Selected Device" 
          />
          <XStack gap="$2">
            <ProjectButton intent="record">Apply</ProjectButton>
            <ProjectButton>Cancel</ProjectButton>
          </XStack>
        </YStack>
      </Dialog.Content>
    </Dialog>
  )
}
```

#### **Storybook for Complex Components**
```typescript
// stories/ProjectListItem.stories.tsx
export const AllVariants: Story = {
  render: () => (
    <YStack gap="$2" padding="$4">
      <ProjectListItem type="navigation" title="Settings" />
      <ProjectListItem type="device" title="Camera 1" />
      <ProjectListItem type="device" active title="Camera 2 (Active)" />
      <ProjectListItem 
        type="toggle" 
        title="Enable Feature"
        iconAfter={<Switch defaultChecked />} 
      />
      <ProjectListItem type="selection" title="Option A" />
    </YStack>
  ),
}
```

#### **Success Criteria**
- [ ] All project-specific UI patterns implemented
- [ ] Custom variants work correctly with theme system
- [ ] Complex interactions function properly
- [ ] Comprehensive Storybook documentation
- [ ] Components are reusable across the project

---

## 🔍 **Benefits of This Approach**

### **Incremental Validation**
- Test each layer before building the next
- Catch integration issues early
- Reduce debugging complexity

### **Storybook as Single Source of Truth**
- Living documentation for all components
- Visual regression testing capability
- Team collaboration and design review

### **Theme Preservation**
- All existing design decisions preserved
- Gradual migration from existing system
- Consistent visual identity maintained

### **Performance Optimization**
- Tamagui's compile-time optimizations
- Tree-shaking of unused components
- Zero-runtime CSS generation

### **Scalability**
- Clear component hierarchy
- Reusable patterns established
- Easy to add new variants

---

## ⚠️ **Common Pitfalls & Solutions**

### **Theme Conflicts**
**Problem**: Existing CSS conflicts with Tamagui styling
**Solution**: Use CSS specificity or CSS-in-JS isolation

### **Bundle Size**
**Problem**: Including unused Tamagui components
**Solution**: Import only needed components, verify tree-shaking

### **Environment Issues**
**Problem**: Tamagui not working in Electron/React Native
**Solution**: Check provider setup, verify build configuration

### **Performance**
**Problem**: Slower than expected rendering
**Solution**: Verify compile-time optimizations are active

---

## 📊 **Timeline Comparison**

### **Traditional Custom Design System**
- Week 1-2: Design token system
- Week 3-4: Core components (Button, Input, etc.)
- Week 5-6: Complex components (Modal, Dropdown, etc.)
- Week 7-8: Integration and polish
- **Total**: 8 weeks

### **Tamagui Integration Approach**
- Day 1: Core foundation
- Day 2-3: Primitives validation
- Day 4-6: Custom variants
- Day 7: Integration and polish
- **Total**: 1 week (7x faster)

---

## 🚀 **Getting Started Checklist**

### **Pre-Integration**
- [ ] Audit existing design system/tokens
- [ ] Identify most common UI patterns in your project
- [ ] Set up development environment with Storybook

### **Step 1: Foundation**
- [ ] Install Tamagui Core
- [ ] Create theme configuration
- [ ] Test basic styling system

### **Step 2: Primitives**
- [ ] Install Tamagui UI
- [ ] Setup Storybook
- [ ] Validate all needed primitives

### **Step 3: Custom Components**
- [ ] Identify custom variant needs
- [ ] Build and test custom components
- [ ] Create comprehensive Storybook documentation

### **Integration**
- [ ] Replace existing components gradually
- [ ] Test in production environment
- [ ] Performance optimization
- [ ] Team training and documentation

---

## 🎯 **Project-Specific Adaptations**

This framework is designed to be adapted for different project types:

### **React Web Applications**
- Focus on responsive design variants
- Optimize for browser performance
- Consider SSR implications

### **Electron Applications**
- Test cross-platform compatibility
- Handle OS-specific styling needs
- Optimize for desktop interactions

### **React Native**
- Use native-compatible components
- Test on multiple device sizes
- Handle platform differences

### **Design System Libraries**
- Focus on component reusability
- Create extensive Storybook documentation
- Consider NPM package distribution

---

**Key Insight**: This three-step approach reduces design system development from weeks to days while maintaining design consistency and providing a robust foundation for long-term maintenance.

*This framework has been battle-tested on complex Electron applications and can be adapted for any React-based project requiring a professional design system foundation.*