# Weave Design System - Pragmatic Implementation Gameplan

## Context & Constraints

### Current Situation
- Need design system components before starting Weave UI rebuild
- Full library repo might be overshooting for immediate needs
- Have solid foundation with extracted Figma tokens (`tokens.ts`)
- Need practical approach that delivers components quickly
- Must ensure components are production-ready for rebuild

### Goal
Build a complete, Figma-accurate design system **within current project** that can later be extracted to a separate library if needed.

## Pragmatic Approach: In-Project Design System

### Why This Approach?
- ✅ **Faster to MVP**: No repository setup overhead
- ✅ **Direct Integration**: Components immediately available for rebuild
- ✅ **Iterative**: Build only what's needed for Weave UI
- ✅ **Future-Proof**: Can extract to library later
- ✅ **Less Risk**: Proven approach before committing to full library

### Strategy
1. **Perfect the components in-project first**
2. **Use for Weave rebuild**
3. **Extract to library later** (if multiple projects need it)

## Implementation Gameplan

### Phase 1: Foundation Cleanup (2-3 days)
**Goal**: Solid token system and build process

#### Tasks:
1. **Audit Current Design System**
   ```bash
   # Review what we have
   ls -la src/design-system/
   ```
   - ✅ Keep: `tokens.ts` (solid foundation)
   - 🔄 Improve: Component implementations 
   - ❌ Remove: Conflicting/unused files

2. **Setup Pure CSS Design System**
   ```css
   /* Generate CSS custom properties from tokens.ts */
   :root {
     --weave-color-brand-primary: #5146e6;
     --weave-color-text-primary: #ffffff;
     /* All our Figma tokens as custom properties */
   }
   ```

3. **Create Component Development Environment**
   ```bash
   # Add Storybook to current project
   npx storybook@latest init
   ```

4. **Setup Testing Framework**
   - Visual regression tests
   - Component accessibility tests
   - Unit tests for interactive components

#### Success Criteria:
- [ ] All Figma tokens converted to CSS custom properties
- [ ] Pure CSS design system working without framework dependencies
- [ ] Storybook running in current project
- [ ] Testing framework setup
- [ ] Clean component folder structure

### Phase 2: Core Components (1 week)
**Goal**: Build 5 essential components with Figma precision

#### Component Priority:
1. **Icon** (Foundation for all other components)
   - Material Symbols integration
   - Size variants (sm, md, lg, xl)
   - Color variants from tokens
   - Accessibility support

2. **Button** (Most used component)
   - All Figma variants: primary, secondary, ghost, destructive
   - All sizes: default, sm, lg, icon
   - Proper hover/focus/disabled states
   - Loading state with spinner

3. **Typography** (Text consistency)
   - Display heading, UI button, UI label, UI description
   - Proper line heights and font weights
   - Responsive sizing

4. **Switch** (Form component)
   - On/off states with proper animations
   - Disabled state
   - Size variants if needed

5. **Container Components**
   - ControlPanel (main container)
   - ControlGroup (form grouping)
   - Proper spacing and borders

#### Development Process Per Component:
1. **Figma Analysis** (30 min)
   - Extract exact measurements, colors, spacing
   - Document all states and variants
   - Create component specification

2. **Token Mapping** (15 min)
   - Map Figma values to design tokens
   - Ensure no hardcoded values

3. **Component Build** (2-3 hours)
   - Build with TypeScript + proper props
   - Use pure CSS with design token custom properties
   - Implement all variants and states

4. **Storybook Story** (30 min)
   - Create story showing all variants
   - Interactive controls for testing
   - Documentation for usage

5. **Testing** (30 min)
   - Visual test against Figma
   - Accessibility test
   - Unit test for interactions

6. **Integration Test** (15 min)
   - Use component in actual UI
   - Verify it works in context

#### Success Criteria:
- [ ] 5 core components completed
- [ ] Each component matches Figma pixel-perfect
- [ ] Storybook stories for all components
- [ ] All tests passing
- [ ] Components used in at least one real UI context

### Phase 3: Form & Complex Components (1 week)
**Goal**: Build remaining components needed for Weave UI

#### Components:
1. **Dropdown/Select**
   - Custom styled dropdown
   - Search functionality if needed
   - Keyboard navigation
   - Loading states

2. **Tabs**
   - Tab list and tab content
   - Active state indicators
   - Keyboard navigation

3. **Modal/Dialog** (if needed for settings)
   - Backdrop and focus management
   - Close on escape
   - Accessibility compliance

4. **Input Fields** (if needed)
   - Text inputs with proper styling
   - Error states
   - Label integration

5. **Loading States**
   - Spinners
   - Skeleton components
   - Progress indicators

#### Success Criteria:
- [ ] All remaining components completed
- [ ] Full component library documented in Storybook
- [ ] Design system style guide page
- [ ] All components tested and verified

### Phase 4: Weave UI Integration (2-3 weeks)
**Goal**: Use design system to build complete Weave UI

#### Process:
1. **Start with Main UI Panel**
   - Replace existing buttons with design system Button
   - Use proper Icon components
   - Apply consistent spacing with tokens

2. **Build Options Panels**
   - Use ControlPanel and ControlGroup components
   - Implement with Dropdown and Switch components
   - Ensure all interactions work

3. **Create Settings Interface**
   - Use Tabs for different settings sections
   - Modal for complex settings if needed
   - Form components for user inputs

4. **Polish & Accessibility**
   - Keyboard navigation throughout
   - Screen reader support
   - Focus management
   - Color contrast verification

#### Success Criteria:
- [ ] Complete Weave UI built with design system
- [ ] All interactions working smoothly
- [ ] Accessibility compliance
- [ ] Performance optimization
- [ ] Ready for user testing

## Practical Considerations

### File Structure (Within Current Project)
```
src/design-system/
├── tokens/
│   ├── index.ts              # Main token exports
│   ├── colors.ts             # Color tokens
│   ├── typography.ts         # Type tokens
│   └── spacing.ts            # Spacing tokens
├── components/
│   ├── Button/
│   │   ├── Button.tsx        # Component
│   │   ├── Button.stories.tsx # Storybook
│   │   ├── Button.test.tsx   # Tests
│   │   └── index.ts          # Export
│   ├── Icon/
│   ├── Switch/
│   └── ...
├── styles/
│   ├── globals.css           # CSS custom properties
│   └── components.css        # Component-specific styles
├── utils/
│   ├── cn.ts                 # Class name utility
│   └── accessibility.ts     # A11y helpers
└── index.ts                  # Main export
```

### Development Tools Setup
```bash
# Add to existing project
npm install @storybook/react @storybook/addon-essentials
npm install class-variance-authority clsx
npm install @testing-library/jest-dom @testing-library/user-event
```

### Quality Gates (Per Component)
- [ ] **Visual**: Matches Figma design exactly
- [ ] **Functional**: All states and interactions work
- [ ] **Accessible**: WCAG 2.1 AA compliance
- [ ] **Typed**: Full TypeScript support
- [ ] **Tested**: Unit tests for logic, visual tests for appearance
- [ ] **Documented**: Storybook story with usage examples

## Risk Mitigation

### Potential Issues & Solutions:

**Issue**: CSS framework conflicts with design tokens
**Solution**: Use pure CSS with custom properties, no framework dependencies

**Issue**: Components don't match Figma precisely
**Solution**: Pixel-perfect validation process, use browser dev tools to measure

**Issue**: Performance problems with complex components
**Solution**: Bundle analysis, code splitting, lazy loading

**Issue**: Accessibility overlooked
**Solution**: Automated accessibility testing in CI, manual screen reader testing

## Timeline Summary

- **Week 1**: Foundation cleanup + core components
- **Week 2**: Form & complex components
- **Week 3-4**: Weave UI implementation
- **Week 5**: Polish, testing, optimization

**Total**: ~5 weeks to complete design system + Weave UI

## Success Metrics

### Component Quality
- 100% Figma design compliance
- 100% TypeScript coverage
- AA accessibility compliance
- < 100ms component render time

### Development Velocity
- Design system components reduce UI development time by 60%
- No design inconsistencies in final UI
- Components reusable across different sections

### Future Readiness
- Components can be extracted to library with minimal changes
- Design system documented for team handoff
- Process established for maintaining/extending system

## Decision Points

### When to Extract to Library?
- **Trigger**: Need to use in 2+ separate projects
- **Process**: Copy working components to new repo
- **Timeline**: Can be done after Weave UI is complete

### When to Expand System?
- **Trigger**: Need components not in current scope
- **Process**: Follow same component development process
- **Priority**: Only build what's actually needed

---

## ⚡ **Critical Decision: No CSS Frameworks**

**Weave Design System Philosophy**: Use **NO CSS frameworks** (Tailwind, Bootstrap, etc.) to ensure:
- ✅ **Pixel-perfect** Figma accuracy without framework constraints
- ✅ **Performance** optimization with zero unused CSS
- ✅ **Complete control** over styling and behavior
- ✅ **Future-proof** approach without framework dependencies

**Implementation**: Pure CSS with design tokens via CSS custom properties or CSS-in-JS.

---

**Key Insight**: This pragmatic approach delivers a complete design system within the current project timeline while maintaining the option to extract to a library later. Focus on building exactly what's needed for the Weave rebuild first.