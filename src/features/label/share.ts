// Отдать готовый PDF: на телефоне — системное «Поделиться» (там выбирают NIIMBOT), иначе — скачать.

/** Имя PDF: символы, запрещённые в именах файлов, → пробел; пусто → «изделие» */
export function labelFileName(name: string): string {
  const safe = name.replace(/[/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `Этикетка — ${safe || 'изделие'}.pdf`
}

/**
 * Вызывать прямо из обработчика нажатия, без `await` перед ним:
 * iOS разрешает `navigator.share` только сразу после жеста пользователя.
 */
export async function shareOrDownload(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      // Закрыли окно «Поделиться» — это не ошибка
      if (e instanceof DOMException && e.name === 'AbortError') return
      // Другая ошибка (нет доступа, сбой) — не молчим, а скачиваем файл
    }
  }
  download(file)
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  // Сразу отзывать нельзя: часть браузеров начинает скачивание асинхронно
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
