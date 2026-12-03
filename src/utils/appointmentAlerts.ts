/**
 * Custom event-based alert trigger for existing active appointments.
 * Uses the internal React ActiveAppointmentAlertModal component without external dependencies.
 */

export function showActiveAppointmentAlert(
  clinicName?: string,
  onNavigateMyAppointments?: () => void
): void {
  window.dispatchEvent(
    new CustomEvent('show-active-appointment-warning', {
      detail: {
        clinicName,
        onNavigate: onNavigateMyAppointments,
      },
    })
  );
}

export const triggerActiveAppointmentAlert = showActiveAppointmentAlert;
