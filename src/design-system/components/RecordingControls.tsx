import React from 'react';
import { cn } from '../utils';
import { Button } from './Button';
import { Icon } from './Icon';

export interface RecordingControlsProps {
  isRecording: boolean;
  isPaused: boolean;
  onRecord: () => void;
  onPause: () => void;
  onStop: () => void;
  className?: string;
}

const RecordingControls = React.forwardRef<HTMLDivElement, RecordingControlsProps>(
  ({ className, isRecording, isPaused, onRecord, onPause, onStop, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center gap-2 rounded-m bg-surface-primary p-2 border border-border-primary',
          className
        )}
        {...props}
      >
        {!isRecording ? (
          <Button
            variant="primary"
            size="icon"
            onClick={onRecord}
            className="bg-control-waveform hover:bg-control-waveform/90"
          >
            <Icon name="play_arrow" />
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              size="icon"
              onClick={onPause}
            >
              <Icon name={isPaused ? 'play_arrow' : 'pause'} />
            </Button>
            <Button
              variant="destructive"
              size="icon"
              onClick={onStop}
            >
              <Icon name="stop" />
            </Button>
          </>
        )}
      </div>
    );
  }
);

RecordingControls.displayName = 'RecordingControls';

export { RecordingControls };