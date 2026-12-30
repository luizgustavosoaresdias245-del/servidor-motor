export function microsoftAuthStatus() {
  return {
    status: 501,
    body: {
      enabled: false,
      message: "Microsoft sign-in is not implemented. Do not send passwords, cookies or session tokens to this server.",
      nextStep: "A future integration must use Microsoft's official OAuth flow and supported APIs."
    }
  };
}
