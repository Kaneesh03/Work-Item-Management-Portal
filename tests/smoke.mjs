import assert from 'node:assert/strict';

const base = process.argv[2] ?? 'http://localhost:5050';
async function request(method, path, expected, body) {
    const response = await fetch(base + '/api/' + path, {
        method, headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
    });
    const text = await response.text();
    assert.equal(response.status, expected, method + ' ' + path + ': ' + text);
    return text && JSON.parse(text);
}

assert.match(await (await fetch(base)).text(), /Orbit/);
const suffix = Date.now();
const created = [];
try {
    for (const path of ['categories','statuses']) {
        const name = path + suffix;
        const {id} = await request('POST', path, 201, {name});
        created.push(path+'/'+id);
        await request('POST', path, 409, {name});
        await request('PUT', path+'/'+id, 200, {name:name+' edited', isClosed:true});
        assert.equal((await request('GET', path+'/'+id, 200)).name, name+' edited');
        assert.ok((await request('GET', path, 200)).some(item => item.id === id));
    }
    const [categoryId,statusId] = created.map(path => +path.split('/')[1]);
    const task = {title:'Smoke test',categoryId,statusId,priority:2,dueDate:'2030-01-01'};
    for (const invalid of [{title:'  '},{priority:4},{categoryId:-1},{dueDate:'bad'}])
        await request('POST','tasks',400,{...task,...invalid});
    const {id} = await request('POST','tasks',201,task);
    const path = 'tasks/'+id;
    created.push(path);
    await request('PUT',path,200,{...task,priority:3});
    assert.equal((await request('GET',path,200)).priority,3);
    assert.ok((await request('GET','tasks',200)).some(t => t.id === id));
    for (const linked of created.slice(0,2)) await request('DELETE',linked,409);
} finally {
    for (const path of created.reverse()) {
        await request('DELETE',path,204);
        await request('GET',path,404);
    }
}
console.log('Portal smoke checks passed');
