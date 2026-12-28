import React from 'react';
import { cn } from '../utils';

// Material Symbols icon names - extend this type as needed
export type IconName = 
  | 'play_arrow'
  | 'pause'
  | 'stop'
  | 'mic'
  | 'mic_off'
  | 'videocam'
  | 'videocam_off'
  | 'settings'
  | 'more_horiz'
  | 'close'
  | 'desktop_mac'
  | 'article'
  | 'expand_more'
  | 'expand_less'
  | 'check'
  | 'add'
  | 'remove'
  | 'edit'
  | 'delete'
  | 'download'
  | 'upload'
  | 'share'
  | 'visibility'
  | 'visibility_off'
  | 'fullscreen'
  | 'speaker_notes'
  | 'notifications'
  | 'bolt'
  | 'info'
  | 'help'
  | 'crop_landscape'
  | 'crop_16_9'
  | 'crop_square'
  | 'crop_portrait'
  | 'crop_rotate'
  | 'smartphone'
  | 'usb'
  | 'teleprompter';

export interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
  name: IconName;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'outlined' | 'filled' | 'rounded' | 'sharp';
  className?: string;
}

const Icon = React.forwardRef<HTMLSpanElement, IconProps>(
  ({ name, size = 'md', variant = 'outlined', className, ...props }, ref) => {
    const sizeClasses = {
      sm: 'text-sm', // 14px
      md: 'text-base', // 16px
      lg: 'text-lg', // 18px
      xl: 'text-xl', // 20px
    };

    const variantClasses = {
      outlined: 'material-symbols-outlined',
      filled: 'material-symbols-filled',
      rounded: 'material-symbols-rounded',
      sharp: 'material-symbols-sharp',
    };

    return (
      <span
        ref={ref}
        className={cn(
          variantClasses[variant],
          sizeClasses[size],
          'select-none',
          className
        )}
        {...props}
      >
        {name}
      </span>
    );
  }
);

Icon.displayName = 'Icon';

export { Icon };