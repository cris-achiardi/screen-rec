import React from 'react';
import { cn } from '../utils';

export interface ControlPanelProps {
  children: React.ReactNode;
  title?: string;
  className?: string;
}

const ControlPanel = React.forwardRef<HTMLDivElement, ControlPanelProps>(
  ({ className, title, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-m border border-border-primary bg-surface-primary p-4',
          className
        )}
        {...props}
      >
        {title && (
          <h3 className="mb-3 text-ui-label-emphasis text-text-primary">
            {title}
          </h3>
        )}
        {children}
      </div>
    );
  }
);

ControlPanel.displayName = 'ControlPanel';

export { ControlPanel };

// Control Group for organizing related controls
export interface ControlGroupProps {
  children: React.ReactNode;
  label?: string;
  description?: string;
  className?: string;
}

const ControlGroup = React.forwardRef<HTMLDivElement, ControlGroupProps>(
  ({ className, label, description, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('space-y-2', className)}
        {...props}
      >
        {label && (
          <label className="text-ui-label text-text-primary">
            {label}
          </label>
        )}
        {description && (
          <p className="text-ui-description text-text-disabled">
            {description}
          </p>
        )}
        {children}
      </div>
    );
  }
);

ControlGroup.displayName = 'ControlGroup';

export { ControlGroup };