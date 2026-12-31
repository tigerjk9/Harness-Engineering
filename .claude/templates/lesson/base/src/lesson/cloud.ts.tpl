// 인터넷에 올렸을 때 쓰는 저장소(Vercel에 연결한 Upstash Redis)에 명령을 보냅니다.

function cloudConfig() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export function cloudIsConnected(): boolean {
  return cloudConfig() !== null;
}

export async function redis<T>(command: string[]): Promise<T> {
  const config = cloudConfig();
  if (!config) throw new Error("저장소가 연결되지 않았습니다.");
  const res = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`저장소가 ${res.status} 로 응답했습니다.`);
  const data = (await res.json()) as { result: T };
  return data.result;
}
