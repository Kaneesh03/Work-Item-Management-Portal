const $ = selector => document.querySelector(selector);
const dialog = $('dialog'), form = $('form'), search = $('#search');
const cat = $('#category'), state = $('#status');
const labels = { tasks: 'task', categories: 'category', statuses: 'status' };
const priorities = ['', 'Low', 'Medium', 'High'];
let page = 'tasks', data = {tasks: [], categories: [], statuses: []}, editing, busy = false;
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

async function api(path, method = 'GET', body) {
    const response = await fetch('/api/' + path, {
        method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
    }).catch(() => { throw Error('Cannot reach the portal. Check your connection and retry.'); });
    if (response.status === 204) return;
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw Error(result?.detail || 'Request failed. Please refresh.');
    return result;
}

function report(target, message) {
    target.textContent = message;
    target.hidden = !message;
}

function options(items) {
    return items.map(x => '<option value="' + x.id + '">' + escapeText(x.name) + '</option>').join('');
}

async function refresh() {
    $('#refresh').disabled = true;
    try {
        const [tasks, categories, statuses, mode] = await Promise.all([...Object.keys(labels),'mode'].map(k => api(k)));
        data = {tasks, categories, statuses};
        $('#mode').textContent = mode.demo ? 'Demo · resets on restart' : 'SQL Server';
        for (const [select, list, name] of [[cat,categories,'categories'],[state,statuses,'statuses']]) {
            const previous = select.value;
            select.innerHTML = '<option value="">All ' + name + '</option>' + options(list);
            select.value = previous;
            if (select.selectedIndex < 0) select.selectedIndex = 0;
        }
        report($('#error'), '');
        render();
    } catch (error) { report($('#error'), error.message); }
    finally { $('#refresh').disabled = false; }
}

function summary() {
    const today = new Date().toLocaleDateString('sv-SE');
    const open = data.tasks.filter(t => !data.statuses.find(s => s.id === t.statusId)?.isClosed);
    const cards = [
        ['Total tasks',data.tasks.length,'#345ce2','#eaf0ff','M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1'],
        ['Open',open.length,'#9150d5','#f4eaff','M12 3a9 9 0 1 0 9 9M12 7v5l4 2M16 4l1 1M20 8h1'],
        ['Completed',data.tasks.length-open.length,'#108662','#dbf8ed','M21 12a9 9 0 1 1-9-9h3M8 11l4 4 9-10'],
        ['Overdue',open.filter(t => t.dueDate && t.dueDate < today).length,'#d74556','#ffecef','M12 3 2 21h20ZM12 10v4M12 17v.1']
    ];
    return cards.map(([name,n,fg,bg,path]) => `<div class="card">${name}<b>${n}</b>
        <svg aria-hidden="true" width="46" height="46" viewBox="0 0 24 24" style="--fg:${fg};--bg:${bg}">
        <path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`).join('');
}

function cells(row) {
    if (page !== 'tasks') {
        const count = data.tasks.filter(t => t[labels[page]+'Id'] === row.id).length;
        return '<td>' + count + ' tasks</td>' + (page === 'statuses' ? '<td>' + (row.isClosed?'Closed':'Open') + '</td>' : '');
    }
    const category = data.categories.find(c => c.id === row.categoryId);
    const status = data.statuses.find(s => s.id === row.statusId);
    const color = status?.isClosed ? 'green' : status?.name === 'In progress' ? 'blue' : '';
    const date = row.dueDate ? new Date(row.dueDate+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : '—';
    return `<td>${escapeText(category?.name ?? '—')}</td><td><span class="${color}">● &nbsp;${escapeText(status?.name ?? '—')}</span></td>
        <td><em class="p${row.priority}">${['','↓','→','↑'][row.priority]} ${priorities[row.priority]}</em></td><td>${date}</td>`;
}

function render() {
    const tasks = page === 'tasks';
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    $('h1').textContent = tasks ? 'Task overview' : page[0].toUpperCase()+page.slice(1);
    $('#add').textContent = '＋ New ' + labels[page];
    $('#stats').innerHTML = tasks ? summary() : '';
    cat.hidden = state.hidden = !tasks;
    search.placeholder = 'Search ' + page + '…';
    const headers = tasks ? ['Task','Category','Status','Priority','Due date'] :
        page === 'statuses' ? ['Status','Usage','Type'] : ['Category','Usage'];
    $('thead').innerHTML = '<tr>'+headers.map(h => '<th>'+h+'</th>').join('')+'<th></th></tr>';
    const rows = data[page].filter(r => (r.name ?? r.title).toLowerCase().includes(search.value.trim().toLowerCase())
        && (!tasks || ((!cat.value || r.categoryId === +cat.value) && (!state.value || r.statusId === +state.value))));
    $('tbody').innerHTML = rows.map(r => `<tr><td><button data-id="${r.id}">${escapeText(r.name ?? r.title)}</button></td>
        ${cells(r)}<td><button data-id="${r.id}" aria-label="Edit ${labels[page]}">•••</button></td></tr>`).join('');
    $('footer').textContent = rows.length ? 'Showing '+rows.length+' of '+data[page].length+' '+page : 'No '+page+' found.';
}

function edit(row) {
    if (busy) return;
    editing = row;
    report($('dialog p'), '');
    if (page === 'tasks' && (!data.categories.length || !data.statuses.length))
        return report($('#error'), 'Create at least one category and status first.');
    $('h2').textContent = (row ? 'Edit ' : 'New ') + labels[page];
    $('#remove').hidden = !row;
    $('#fields').innerHTML = page === 'tasks' ? `
        <label>Title<input required maxlength="150" name="title"></label>
        <label>Category<select name="categoryId">${options(data.categories)}</select></label>
        <label>Status<select name="statusId">${options(data.statuses)}</select></label>
        <label>Priority<select name="priority"><option value="1">Low</option><option selected value="2">Medium</option><option value="3">High</option></select></label>
        <label>Due date<input type="date" name="dueDate"></label>
        <label>Notes<textarea maxlength="2000" name="notes"></textarea></label>` :
        '<label>Name<input required maxlength="60" name="name"></label>' +
        (page === 'statuses' ? '<label><input type="checkbox" name="isClosed"> Counts as completed</label>' : '');
    for (const field of form.elements) {
        if (!field.name || !row) continue;
        if (field.type === 'checkbox') field.checked = row.isClosed;
        else field.value = row[field.name] ?? '';
    }
    dialog.showModal();
}

async function mutate(remove) {
    if (busy || (remove && !confirm('Delete this '+labels[page]+'?'))) return;
    const body = Object.fromEntries(new FormData(form));
    if (page === 'tasks') {
        for (const key of ['categoryId','statusId','priority']) body[key] = +body[key];
        body.dueDate ||= null;
    } else if (page === 'statuses') body.isClosed = !!body.isClosed;
    busy = true;
    try {
        await api(page + (editing ? '/'+editing.id : ''), remove ? 'DELETE' : editing ? 'PUT' : 'POST', remove ? undefined : body);
        dialog.close();
        await refresh();
    } catch (error) { report($('dialog p'),error.message); }
    finally { busy = false; }
}

$('nav').onclick = e => {
    if (!e.target.dataset.page) return;
    page = e.target.dataset.page;
    search.value = '';
    render();
};
$('tbody').onclick = e => {
    if (e.target.dataset.id) edit(data[page].find(r => r.id === +e.target.dataset.id));
};
search.oninput = cat.onchange = state.onchange = render;
$('#add').onclick = () => edit();
$('#close').onclick = () => dialog.close();
$('#refresh').onclick = refresh;
$('#remove').onclick = () => mutate(true);
form.onsubmit = e => { e.preventDefault(); mutate(false); };
render();
refresh();
