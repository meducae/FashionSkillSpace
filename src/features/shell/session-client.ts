/**
 * Client calls for the session (sign out). Endpoint owned by atelier-platform (architecture §5):
 * Origin-checked POST that clears the httpOnly session cookie.
 */
export async function signOut(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/signout", {
      method: "POST",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
    return res.ok;
  } catch {
    return false;
  }
}
