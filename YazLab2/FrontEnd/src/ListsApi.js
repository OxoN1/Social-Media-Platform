export const API_BASE = 'http://localhost:5000/api';

export async function fetchUserLists(email) {
  if (!email) return { lists: [] };
  const res = await fetch(`${API_BASE}/lists?email=${encodeURIComponent(email)}`);
  if (!res.ok) return { lists: [] };
  const json = await res.json().catch(()=>({}));
  return json;
}

// createList: Description alaný boþ ise payload'ta hiç gönderilmez (backend model binding sorunlarýný engellemek için)
export async function createList(email, name, description = null) {
  const payload = { Email: email, Name: name };
  if (description !== null && description !== undefined && String(description).trim() !== '') {
    payload.Description = description;
  }
  const res = await fetch(`${API_BASE}/lists/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res;
}

export async function addItemToList(payload) {
  const res = await fetch(`${API_BASE}/lists/add-item`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res;
}

export async function fetchListItems(email, listId) {
  const res = await fetch(`${API_BASE}/lists/items?email=${encodeURIComponent(email)}&listId=${listId}`);
  if (!res.ok) return { items: [] };
  return await res.json().catch(()=>({ items: [] }));
}

export async function deleteList(email, listId) {
  const res = await fetch(`${API_BASE}/lists/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Email: email, ListId: listId })
  });
  return res;
}

export async function removeListItem(email, listId, itemId) {
  const res = await fetch(`${API_BASE}/lists/remove-item`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Email: email, ListId: listId, ItemId: itemId })
  });
  return res;
}