function csvCell(value) {
  let text = value == null ? '' : String(value)
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) {
    text = `'${text}`
  }
  return `"${text.replace(/"/g, '""')}"`
}

function toCsv(rows) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
}

module.exports = { csvCell, toCsv }
