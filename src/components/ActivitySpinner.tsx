type ActivitySpinnerProps = {
  className?: string;
  label?: string;
};

/** iOS-style activity indicator (12 ticks). */
export function ActivitySpinner({ className = '', label = 'Loading' }: ActivitySpinnerProps) {
  return (
    <div
      className={`relative h-8 w-8 ${className}`}
      role="status"
      aria-label={label}
    >
      {Array.from({ length: 12 }, (_, index) => (
        <span
          key={index}
          className="activity-spinner-blade"
          style={{
            transform: `rotate(${index * 30}deg)`,
            animationDelay: `${-(11 - index) * (1 / 12)}s`,
          }}
        />
      ))}
    </div>
  );
}
