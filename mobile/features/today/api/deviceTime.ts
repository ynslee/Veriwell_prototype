/** The dashboard and its displayed timestamps follow the device's IANA zone. */
export const getDeviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
