// Отдать готовый PDF: открыть его во встроенном просмотрщике браузера. Там кнопка «Поделиться»
// показывает NIIMBOT — приложение берёт только настоящий файл («Открыть в…»), а в окне
// navigator.share({ files }) на iPhone его нет.

/** Имя PDF: символы, запрещённые в именах файлов, → пробел; пусто → «изделие» */
export function labelFileName(name: string): string {
  const safe = name.replace(/[/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `Этикетка — ${safe || 'изделие'}.pdf`
}

/** Ссылка на прошлый PDF: просмотрщику она нужна, пока открыт, — отзываем, только когда открываем новый */
let lastUrl: string | null = null

/**
 * Открывает PDF в новой вкладке (окне). Вызывать прямо из обработчика нажатия, без `await`
 * перед ним: иначе браузер сочтёт окно непрошеным и заблокирует. Заблокировал — скачиваем файл.
 */
export function openPdf(file: File): void {
  if (lastUrl) URL.revokeObjectURL(lastUrl)
  const url = URL.createObjectURL(file)
  lastUrl = url
  const w = window.open(url, '_blank')
  if (!w) download(url, file.name)
}

function download(url: string, fileName: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
}
