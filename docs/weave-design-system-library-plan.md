# Weave Design System Library - Development Plan

## Problem Analysis & Learnings

### What Went Wrong Initially
1. **Workflow Imprecision**: Tried to build entire system at once instead of component-by-component
2. **Component Quality**: Components didn't match Figma specifications precisely
3. **Tailwind Conflicts**: Utility-first approach conflicts with design system tokens
4. **Token Integration**: Custom classes like `bg-surface-primary` not properly integrated with build tools
5. **Testing Approach**: No isolated testing environment for components

### Key Insights
- ✅ **Figma Variables Extracted Correctly**: Our token extraction process works
- ✅ **Tokens Structure Sound**: `tokens.ts` provides solid foundation
- ❌ **Component Implementation Flawed**: Components don't match Figma precision
- ❌ **Styling Approach Wrong**: Fighting against Tailwind instead of working with design tokens

## Solution: React Design System Library

### Why Library Approach?
- **Precision**: Can match Figma exactly without host app constraints
- **Reusability**: Use in current app + Weave rebuild + future projects
- **Version Control**: Independent versioning and testing
- **No Framework Conflicts**: Own styling approach, no Tailwind interference
- **Professional Distribution**: NPM package approach

### Why Separate Repository?

#### **Professional Benefits:**
- **Independent Versioning**: Library can evolve at its own pace
- **Clear Ownership**: Design system becomes a first-class product
- **Team Collaboration**: Designers/developers can contribute independently
- **Documentation**: README, examples, and docs focused purely on design system

#### **Technical Benefits:**
- **Clean Dependencies**: No conflicts with host application dependencies
- **Build Optimization**: Tailored build process for library distribution
- **Testing Isolation**: Pure component testing without application complexity
- **Package Publishing**: Easy to publish to NPM registry

#### **Workflow Benefits:**
- **Storybook Hosting**: Deploy Storybook as living documentation
- **CI/CD Pipeline**: Automated testing, building, and publishing
- **Issue Tracking**: Design system bugs/features tracked separately
- **Contribution Guidelines**: Clear process for design system contributions

## Implementation Plan

### Phase 1: Repository & Foundation Setup

1. **Create Separate Repository**
   ```bash
   # Create new repo on GitHub: weave-design-system
   git clone https://github.com/your-username/weave-design-system.git
   cd weave-design-system
   ```

2. **Initialize Library Project**
   ```bash
   npm create vite@latest . -- --template react-ts
   # or use library-specific template
   npx create-react-library weave-design-system
   ```

3. **Repository Structure**
   ```
   weave-design-system/             # New repository root
   ├── .github/
   │   └── workflows/
   │       ├── test.yml             # CI testing
   │       ├── release.yml          # NPM publishing
   │       └── storybook.yml        # Deploy Storybook
   ├── src/
   │   ├── tokens/
   │   │   ├── index.ts             # Export all tokens
   │   │   ├── colors.ts            # Color tokens
   │   │   ├── typography.ts        # Typography tokens
   │   │   ├── spacing.ts           # Spacing tokens
   │   │   └── radius.ts            # Border radius tokens
   │   ├── components/
   │   │   ├── Button/
   │   │   ├── Icon/
   │   │   ├── Switch/
   │   │   └── ...
   │   ├── styles/
   │   │   ├── global.css           # CSS custom properties
   │   │   └── reset.css            # Base styles
   │   └── index.ts                 # Main library export
   ├── stories/                     # Storybook stories
   ├── docs/                        # Library documentation
   ├── package.json                 # @weave/design-system
   ├── README.md                    # Library documentation
   ├── .storybook/                  # Storybook configuration
   └── storybook-static/            # Published docs
   ```

4. **Copy Foundation from Current Project**
   ```bash
   # Copy existing tokens.ts as starting point
   cp ../screen-rec/src/design-system/tokens.ts src/tokens/index.ts
   
   # Copy any working components as reference
   cp -r ../screen-rec/src/design-system/components src/reference/
   ```

5. **Base Token Implementation** (Using our existing `tokens.ts`)
   - Convert to CSS custom properties
   - Setup TypeScript definitions
   - Create token provider/context

### Phase 2: Component-by-Component Development

#### Workflow for Each Component:
1. **Figma Analysis**: Extract exact specs from Figma
2. **Token Mapping**: Map Figma values to design tokens
3. **Component Build**: Create React component with precise styling
4. **Story Creation**: Build Storybook story showing all variants
5. **Testing**: Visual regression testing against Figma
6. **Documentation**: Component API and usage docs

#### Component Priority Order:
1. **Foundation Components**
   - Icon (Material Symbols integration)
   - Button (all variants)
   - Typography components

2. **Form Components**
   - Switch
   - Dropdown
   - Input fields

3. **Layout Components**
   - ControlPanel
   - ControlGroup
   - Container components

4. **Complex Components**
   - Tabs
   - RecordingControls
   - Navigation components

### Phase 3: Library Packaging & Distribution

1. **Build System**
   - Rollup/Vite for bundling
   - TypeScript declarations
   - CSS extraction
   - Tree-shaking support

2. **Package Configuration**
   ```json
   {
     "name": "@weave/design-system",
     "version": "0.1.0",
     "main": "dist/index.js",
     "module": "dist/index.esm.js",
     "types": "dist/index.d.ts",
     "files": ["dist"],
     "peerDependencies": {
       "react": ">=17.0.0",
       "react-dom": ">=17.0.0"
     }
   }
   ```

3. **Installation & Usage**
   ```bash
   npm install @weave/design-system
   ```
   
   ```tsx
   import { Button, Icon, Switch } from '@weave/design-system';
   import '@weave/design-system/dist/styles.css';
   
   function App() {
     return (
       <Button variant="primary">
         <Icon name="play_arrow" />
         Start Recording
       </Button>
     );
   }
   ```

## Token Foundation (Current `tokens.ts` as Base)

### What We Have ✅
```typescript
// Our current tokens.ts provides:
export const colors = {
  brand: { primary: '#5146e6', hover: '#401aca' },
  text: { primary: '#ffffff', inverted: '#111111', disabled: '#ffffff66' },
  interactive: { hover: '#111111', selectedBg: '#5146e666' },
  surface: { primary: '#1e1e1ee5', subtle: '#ffffff33' },
  control: { waveform: '#26e589', off: '#ef1313' },
  border: { primary: '#363636' }
};

export const typography = {
  ui: {
    button: { fontFamily: 'Lexend Deca', fontSize: 16, fontWeight: 500 },
    label: { fontFamily: 'Lexend Deca', fontSize: 16, fontWeight: 300 },
    // ... etc
  }
};

export const spacing = { 0: 0, 1: 2, 2: 4, 3: 8, 4: 12, 5: 16, 6: 24, 7: 32 };
export const radius = { s: 8, m: 12 };
```

### Library Enhancement Plan
1. **CSS Custom Properties Generation**
   ```css
   :root {
     --weave-color-brand-primary: #5146e6;
     --weave-color-brand-hover: #401aca;
     --weave-font-family: 'Lexend Deca', sans-serif;
     --weave-space-4: 12px;
     --weave-radius-m: 12px;
   }
   ```

2. **TypeScript Token Types**
   ```typescript
   export type WeaveColor = keyof typeof colors.brand | keyof typeof colors.text;
   export type WeaveSpacing = keyof typeof spacing;
   export type WeaveRadius = keyof typeof radius;
   ```

3. **Component Styling Approach** (No CSS Frameworks)
   - **Pure CSS-in-JS** (styled-components/emotion) with design tokens OR
   - **CSS Modules** with token references OR
   - **CSS custom properties** with vanilla CSS classes
   - **No Tailwind, Bootstrap, or other CSS frameworks** - complete control

## Development Tools & Workflow

### Required Tools
1. **Storybook**: Component development and documentation
2. **Chromatic/Percy**: Visual regression testing
3. **Jest + Testing Library**: Unit testing
4. **Rollup/Vite**: Library bundling
5. **TypeScript**: Type safety

### Quality Gates
- [ ] Each component matches Figma pixel-perfect
- [ ] All component variants implemented
- [ ] Accessibility compliance (WCAG 2.1 AA)
- [ ] TypeScript types for all props
- [ ] Storybook story for each component
- [ ] Unit tests for component logic

## Repository Setup & Management

### Repository Naming Options
- `weave-design-system` ✅ **Recommended** (clear and descriptive)
- `weave-ui` (shorter, common pattern)
- `weave-components` (component-focused)

### Development Workflow Commands
```bash
# In design system repository
npm run dev          # Development server
npm run storybook    # Component development environment
npm run build        # Build library for distribution
npm run test         # Run tests
npm run lint         # Code linting
npm publish          # Publish to NPM registry

# Documentation
npm run docs:build   # Build documentation
npm run docs:deploy  # Deploy Storybook to GitHub Pages
```

### CI/CD Pipeline (.github/workflows/)
1. **test.yml**: Run tests on every PR
2. **release.yml**: Automated NPM publishing on version tags
3. **storybook.yml**: Deploy Storybook documentation
4. **visual-regression.yml**: Visual testing against Figma designs

## Integration with Current Project

### Phase 1: Local Development
```bash
# In your screen-rec project, install local library
npm install file:../weave-design-system

# Import and use components
import { Button, Icon } from '@weave/design-system';
import '@weave/design-system/dist/styles.css';
```

### Phase 2: Published Package
```bash
# In any project, install from NPM
npm install @weave/design-system
```

```typescript
// Same imports work
import { Button, Icon } from '@weave/design-system';
import '@weave/design-system/dist/styles.css';
```

### Migration Strategy
1. **Parallel Development**: Build library components alongside current development
2. **Isolated Testing**: Test library components in Storybook environment
3. **Gradual Integration**: Replace existing components with library versions one-by-one
4. **Full Migration**: Use library as foundation for Weave rebuild project
5. **Multi-Project Usage**: Install in future projects as standard dependency

## Success Metrics

### Quality Metrics
- 100% Figma design compliance
- < 5ms component render time
- 100% TypeScript coverage
- AA accessibility compliance
- Zero console warnings/errors

### Adoption Metrics
- Library successfully imported into 2+ projects
- All main UI components available
- Documentation complete
- Developer onboarding < 30 minutes

## Next Steps

1. **Immediate**: Create separate library project structure
2. **Week 1**: Setup tooling (Storybook, build system, testing)
3. **Week 2-3**: Build foundation components (Button, Icon, Switch)
4. **Week 4**: Test integration with current project
5. **Week 5+**: Complete component library

## Questions to Resolve

1. **Styling Approach**: CSS-in-JS vs CSS Modules vs styled-components?
2. **Bundle Size**: What's acceptable bundle size for the library?
3. **Material Symbols**: Bundle icons or require separate installation?
4. **Theme Customization**: Support for theme overrides/customization?
5. **Browser Support**: IE11 support needed or modern browsers only?

---

**Key Insight**: Our `tokens.ts` is the perfect foundation. The issue was component implementation precision, not token extraction. Library approach solves the precision and reusability problems while leveraging our solid token foundation.