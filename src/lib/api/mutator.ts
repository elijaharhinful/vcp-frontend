import axios, { type AxiosRequestConfig } from "axios";

// Backend has a global `/api` prefix, so baseURL is the ORIGIN only —
// generated paths already carry `/api/...`. (setup doc §4: base-URL double-prefix)
const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_ORIGIN ?? "http://localhost:5001";

export const AXIOS_INSTANCE = axios.create({ baseURL: API_ORIGIN });

// Attach the bearer token on the client.
AXIOS_INSTANCE.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("vcp_access_token");
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Unwrap the API's { success, data } envelope so hooks receive DTOs directly.
export const customInstance = <T>(config: AxiosRequestConfig): Promise<T> => {
  const source = axios.CancelToken.source();
  const promise = AXIOS_INSTANCE({ ...config, cancelToken: source.token }).then(
    (res) =>
      (res.data && typeof res.data === "object" && "data" in res.data
        ? res.data.data
        : res.data) as T,
  );
  // Let TanStack Query abort the request on unmount / key change.
  (promise as unknown as { cancel: () => void }).cancel = () =>
    source.cancel("Query was cancelled");
  return promise;
};

export default customInstance;
