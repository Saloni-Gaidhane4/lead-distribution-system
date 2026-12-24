export function canTransitionAssignmentStatus(currentStatus, nextStatus) {
  if (nextStatus === "ACCEPTED") {
    return currentStatus === "PENDING";
  }
  if (nextStatus === "COMPLETED") {
    return currentStatus === "ACCEPTED";
  }
  return false;
}
