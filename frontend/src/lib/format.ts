// "2027-01-31" to "Jan 31, 2027". Dates are taken as local, not UTC.
export const formatDate = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export const formatTime = (time: string) =>
  new Date(time).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
