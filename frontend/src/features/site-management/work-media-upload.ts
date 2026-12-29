export const maxWorkVideoBytes = 100_000_000;
export function workVideoMime(file: Pick<File, "name" | "type" | "size">) {
  if (!file.size || file.size > maxWorkVideoBytes) throw new Error("O vídeo deve ter até 100 MB.");
  const mime =
    file.type ||
    (/\.mp4$/i.test(file.name) ? "video/mp4" : /\.webm$/i.test(file.name) ? "video/webm" : "");
  if (!["video/mp4", "video/webm"].includes(mime))
    throw new Error(
      "Escolha um vídeo MP4 ou WebM. Para maior compatibilidade, exporte em MP4 (H.264).",
    );
  return mime;
}
async function checkPlayable(file: File) {
  const url = URL.createObjectURL(file),
    video = document.createElement("video");
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () =>
          reject(
            new Error("Não foi possível abrir o vídeo. Exporte em MP4 (H.264) e tente novamente."),
          ),
        20_000,
      );
      const finish = (valid: boolean) => {
        window.clearTimeout(timer);
        valid
          ? resolve()
          : reject(
              new Error(
                "Este vídeo não pôde ser reproduzido. Exporte em MP4 (H.264) e tente novamente.",
              ),
            );
      };
      video.onloadedmetadata = () =>
        finish(video.videoWidth > 0 && video.videoHeight > 0 && video.duration > 0);
      video.onerror = () => finish(false);
      video.preload = "metadata";
      video.src = url;
    });
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
export async function uploadWorkVideo(
  file: File,
  onProgress: (percent: number) => void,
): Promise<{ url: string }> {
  const mime = workVideoMime(file);
  await checkPlayable(file);
  return new Promise((resolve, reject) => {
    const upload = new XMLHttpRequest();
    upload.open("POST", "/api/site/video");
    upload.setRequestHeader("Content-Type", mime);
    upload.timeout = 300_000;
    upload.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    upload.onload = () => {
      let response: { url?: string; error?: string } = {};
      try {
        response = JSON.parse(upload.responseText);
      } catch {
        /* Report a readable error below. */
      }
      if (upload.status >= 200 && upload.status < 300 && typeof response.url === "string")
        resolve({ url: response.url });
      else
        reject(
          new Error(
            response.error ||
              "Não foi possível enviar o vídeo. Confira sua conexão e tente novamente.",
          ),
        );
    };
    upload.onerror = () =>
      reject(new Error("O envio foi interrompido. Confira sua conexão e tente novamente."));
    upload.ontimeout = () =>
      reject(
        new Error("O envio demorou demais. Tente um arquivo menor ou uma conexão mais rápida."),
      );
    upload.send(file);
  });
}
