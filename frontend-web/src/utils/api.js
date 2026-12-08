
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:5000";



export function getToken() {
  if (typeof window === "undefined") return null;

  return sessionStorage.getItem("token") || null;
}

export function setToken(token) {
  if (typeof window === "undefined") return;

  if (token) {
    sessionStorage.setItem("token", token);
  } else {
    sessionStorage.removeItem("token");
  }
}

export function removeToken() {
  if (typeof window === "undefined") return;

  sessionStorage.removeItem("token");
  sessionStorage.removeItem("user");
}


export function getUser() {
  if (typeof window === "undefined") return null;

  const user = sessionStorage.getItem("user");

  try {
    return user ? JSON.parse(user) : null;
  } catch (error) {
    console.error("Gagal membaca data user:", error);
    return null;
  }
}

export function setUser(user) {
  if (typeof window === "undefined") return;

  if (user) {
    sessionStorage.setItem("user", JSON.stringify(user));
  } else {
    sessionStorage.removeItem("user");
  }
}



export async function fetchApi(endpoint, options = {}) {
  const token = getToken();

  const headers = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] =
      headers["Content-Type"] || "application/json";
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  let data;
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const error = new Error(
      data && data.message
        ? data.message
        : `Request failed: ${response.status}`
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}



export default {
  getToken,
  setToken,
  removeToken,
  getUser,
  setUser,
  fetchApi,
};
