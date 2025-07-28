/**
 * Safe logging utility to prevent EPIPE errors during development
 * Provides error-resistant console logging with fallback handling
 */

export class SafeLogger {
  private static errorCount = 0;
  private static maxErrors = 5;
  private static silenceAfterErrors = false;

  /**
   * Safe console.log that catches EPIPE and other logging errors
   */
  static log(message: string, ...args: any[]): void {
    if (this.silenceAfterErrors) return;

    try {
      console.log(message, ...args);
    } catch (error) {
      this.handleLogError(error, 'log');
    }
  }

  /**
   * Safe console.error that catches EPIPE and other logging errors
   */
  static error(message: string, ...args: any[]): void {
    if (this.silenceAfterErrors) return;

    try {
      console.error(message, ...args);
    } catch (error) {
      this.handleLogError(error, 'error');
    }
  }

  /**
   * Safe console.warn that catches EPIPE and other logging errors
   */
  static warn(message: string, ...args: any[]): void {
    if (this.silenceAfterErrors) return;

    try {
      console.warn(message, ...args);
    } catch (error) {
      this.handleLogError(error, 'warn');
    }
  }

  /**
   * Safe console.debug that catches EPIPE and other logging errors
   */
  static debug(message: string, ...args: any[]): void {
    if (this.silenceAfterErrors) return;

    try {
      console.debug(message, ...args);
    } catch (error) {
      this.handleLogError(error, 'debug');
    }
  }

  /**
   * Handle logging errors and implement fallback strategy
   */
  private static handleLogError(error: any, level: string): void {
    this.errorCount++;
    
    // After too many errors, silence logging to prevent cascading failures
    if (this.errorCount >= this.maxErrors) {
      this.silenceAfterErrors = true;
      return;
    }

    // Try to log the error to stderr if available
    try {
      if (process && process.stderr && process.stderr.write) {
        process.stderr.write(`[SafeLogger] ${level} error: ${error.message || error}\n`);
      }
    } catch {
      // Even stderr failed, completely silence logging
      this.silenceAfterErrors = true;
    }
  }

  /**
   * Reset error tracking (useful for testing)
   */
  static reset(): void {
    this.errorCount = 0;
    this.silenceAfterErrors = false;
  }

  /**
   * Check if logging is currently silenced
   */
  static isSilenced(): boolean {
    return this.silenceAfterErrors;
  }
}

// Export convenience functions for easy replacement of console methods
export const safeLog = SafeLogger.log.bind(SafeLogger);
export const safeError = SafeLogger.error.bind(SafeLogger);
export const safeWarn = SafeLogger.warn.bind(SafeLogger);
export const safeDebug = SafeLogger.debug.bind(SafeLogger);