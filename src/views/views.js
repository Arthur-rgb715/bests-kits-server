function escapeHTML(valor){
    return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "<lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
}

function render(content, title = "Melhores_Kits"){
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHTML(title)}</title>
</head>
<body>
    ${content}
</body>
</html>`
}

function link(href, label){
    return `<a href="${href}">${label}</a>`
}