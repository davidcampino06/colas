type OrderStatus = 'PENDING' | 'IN_PREPARATION' | 'DELIVERED' | 'CANCELLED';

class Customer {
  constructor(public readonly id: number, private name: string, private phone: string) {}
  getName(): string { return this.name; }
  getPhone(): string { return this.phone; }
  updateContact(name: string, phone: string): void { this.name = name; this.phone = phone; }
}

class Product {
  constructor(public readonly id: number, private name: string, private category: string, private price: number) {
    if (price < 0) throw new Error('Product price cannot be negative.');
  }
  getName(): string { return this.name; }
  getCategory(): string { return this.category; }
  getPrice(): number { return this.price; }
}

class OrderDetail {
  constructor(private product: Product, private quantity: number) {
    if (quantity <= 0) throw new Error('Quantity must be greater than zero.');
  }
  getProduct(): Product { return this.product; }
  getQuantity(): number { return this.quantity; }
  getSubtotal(): number { return this.product.getPrice() * this.quantity; }
  increase(): void { this.quantity += 1; }
  decrease(): void { if (this.quantity > 0) this.quantity -= 1; }
}

class Order {
  private status: OrderStatus = 'PENDING';
  private details: OrderDetail[] = [];
  private readonly createdAt = new Date();
  constructor(public readonly id: number, private customer: Customer) {}
  addProduct(product: Product, quantity: number): void {
    if (quantity <= 0) throw new Error('Quantity must be greater than zero.');
    const existing = this.details.find(detail => detail.getProduct().id === product.id);
    if (existing) { for (let index = 0; index < quantity; index += 1) existing.increase(); } else this.details.push(new OrderDetail(product, quantity));
  }
  getCustomer(): Customer { return this.customer; }
  getDetails(): OrderDetail[] { return [...this.details]; }
  getStatus(): OrderStatus { return this.status; }
  getCreatedAt(): Date { return this.createdAt; }
  calculateTotal(): number { return this.details.reduce((total, detail) => total + detail.getSubtotal(), 0); }
  changeStatus(status: OrderStatus): void { this.status = status; }
  getSummary(): string { return this.details.map(detail => `${detail.getProduct().getName()} ×${detail.getQuantity()}`).join(' · '); }
}

class OrderQueue {
  private orders: Order[] = [];
  // Adds an order at the rear. This is the ENQUEUE operation.
  enqueue(order: Order): void { this.orders.push(order); }
  // Removes and returns the first order. This is DEQUEUE and preserves FIFO.
  dequeue(): Order | undefined { return this.orders.shift(); }
  // Reads the first order without removing it. This is PEEK.
  peek(): Order | undefined { return this.orders[0]; }
  isEmpty(): boolean { return this.orders.length === 0; }
  size(): number { return this.orders.length; }
  getOrders(): Order[] { return [...this.orders]; }
  remove(orderId: number): Order | undefined { const index = this.orders.findIndex(order => order.id === orderId); return index >= 0 ? this.orders.splice(index, 1)[0] : undefined; }
}

class Restaurant {
  private customers: Customer[] = [];
  private products: Product[] = [];
  private history: Order[] = [];
  private queue = new OrderQueue();
  private nextOrderId = 1;
  addCustomer(name: string, phone = 'N/A'): Customer { const customer = new Customer(this.customers.length + 1, name, phone); this.customers.push(customer); return customer; }
  addProduct(product: Product): void { this.products.push(product); }
  createOrder(customer: Customer, selections: { product: Product; quantity: number }[]): Order { if (!selections.length) throw new Error('Add at least one dish.'); const order = new Order(this.nextOrderId++, customer); selections.forEach(selection => order.addProduct(selection.product, selection.quantity)); this.queue.enqueue(order); return order; }
  serveNext(): Order | undefined { const order = this.queue.dequeue(); if (!order) return undefined; order.changeStatus('DELIVERED'); this.history.unshift(order); return order; }
  cancel(orderId: number): Order | undefined { const order = this.queue.remove(orderId); if (!order) return undefined; order.changeStatus('CANCELLED'); this.history.unshift(order); return order; }
  getCustomers(): Customer[] { return [...this.customers]; }
  getProducts(): Product[] { return [...this.products]; }
  getQueue(): OrderQueue { return this.queue; }
  getHistory(): Order[] { return [...this.history]; }
}

const money = (value: number): string => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value).replace('US$', '$');
const restaurant = new Restaurant();
['David', 'Maria', 'Carlos', 'Andrea'].forEach(name => restaurant.addCustomer(name));
[
  ['Roasted guinea pig', 'Main', 25000], ['Lapingachos', 'Main', 18000], ['Fried pork', 'Main', 22000], ['Anejo empanadas', 'Side', 6000], ['Potato locro', 'Soup', 14000], ['Paila ice cream', 'Dessert', 8000],
].forEach(([name, category, price], index) => restaurant.addProduct(new Product(index + 1, name as string, category as string, price as number)));
const demoOrders = [[0, 0, 1], [1, 1, 1], [2, 2, 1], [3, 3, 2]];
demoOrders.forEach(([customerIndex, productIndex, quantity]) => restaurant.createOrder(restaurant.getCustomers()[customerIndex], [{ product: restaurant.getProducts()[productIndex], quantity }]));

const $ = <T extends HTMLElement>(selector: string): T => document.querySelector(selector) as T;
const queueList = $('#queue-list'); const historyList = $('#history-list'); const customerSelect = $('#customer-select') as HTMLSelectElement; const productOptions = $('#product-options'); const modalTotal = $('#modal-total'); const orderDialog = $('#order-dialog') as HTMLDialogElement; let activeFilter = 'all';

function render(): void {
  const orders = restaurant.getQueue().getOrders();
  queueList.innerHTML = orders.length ? orders.map((order, index) => `<article class="queue-ticket ${index === 0 ? 'is-next' : ''}" data-id="${order.id}"><div class="ticket-number">#${String(order.id).padStart(3, '0')}<small>${index === 0 ? 'NEXT' : `WAIT ${index}`}</small></div><div class="ticket-main"><strong>${order.getCustomer().getName()}</strong><span>${order.getSummary()}</span></div><div class="ticket-total">${money(order.calculateTotal())}</div><button class="cancel-ticket" data-cancel="${order.id}" aria-label="Cancel order">×</button></article>`).join('') : '<div class="empty-state"><span>∅</span><strong>No pending orders</strong><p>The queue is ready for its next ticket.</p></div>';
  const next = restaurant.getQueue().peek(); $('#next-order-card').innerHTML = next ? `<div class="next-ticket-id">#${String(next.id).padStart(3, '0')}</div><h3>${next.getCustomer().getName()}</h3><p>${next.getSummary()}</p><strong>${money(next.calculateTotal())}</strong>` : '<div class="next-empty">No next order<br /><span>Queue is empty</span></div>';
  const history = restaurant.getHistory().filter(order => activeFilter === 'all' || order.getStatus().toLowerCase() === activeFilter);
  historyList.innerHTML = history.length ? history.map(order => `<div class="history-row"><span class="mono">#${String(order.id).padStart(3, '0')}</span><strong>${order.getCustomer().getName()}</strong><span>${order.getSummary()}</span><span>${money(order.calculateTotal())}</span><span class="badge ${order.getStatus().toLowerCase()}">${order.getStatus().replace('_', ' ')}</span></div>`).join('') : '<div class="history-empty">No tickets in this view.</div>';
  $('#stat-queue').textContent = String(restaurant.getQueue().size()); $('#stat-preparing').textContent = '0'; $('#stat-delivered').textContent = String(restaurant.getHistory().filter(order => order.getStatus() === 'DELIVERED').length); $('#stat-sales').textContent = money(restaurant.getHistory().filter(order => order.getStatus() === 'DELIVERED').reduce((sum, order) => sum + order.calculateTotal(), 0)); $('#nav-history-count').textContent = String(restaurant.getHistory().length);
}

function renderForm(): void {
  customerSelect.innerHTML = restaurant.getCustomers().map(customer => `<option value="${customer.id}">${customer.getName()}</option>`).join('');
  productOptions.innerHTML = restaurant.getProducts().map(product => `<label class="product-option"><input type="checkbox" data-product="${product.id}" /><span><strong>${product.getName()}</strong><small>${product.getCategory()}</small></span><b>${money(product.getPrice())}</b><input class="quantity-input" type="number" min="1" value="1" data-quantity="${product.id}" disabled /></label>`).join('');
}
function showToast(message: string, tone = 'success'): void { const toast = document.createElement('div'); toast.className = `toast ${tone}`; toast.innerHTML = `<span>${tone === 'success' ? '✓' : '!'}</span>${message}`; $('#toast-region').append(toast); setTimeout(() => toast.remove(), 3200); }

$('#open-order-button').addEventListener('click', () => { renderForm(); orderDialog.showModal(); }); $('#close-dialog').addEventListener('click', () => orderDialog.close()); $('#serve-button').addEventListener('click', () => { const order = restaurant.serveNext(); if (!order) return showToast('The queue is empty.', 'warning'); render(); showToast(`Order #${String(order.id).padStart(3, '0')} served to ${order.getCustomer().getName()}.`); });
productOptions.addEventListener('change', event => { const target = event.target as HTMLInputElement; if (target.matches('[data-product]')) { const quantity = document.querySelector(`[data-quantity="${target.dataset.product}"]`) as HTMLInputElement; quantity.disabled = !target.checked; } const total = [...document.querySelectorAll<HTMLInputElement>('[data-product]:checked')].reduce((sum, input) => { const product = restaurant.getProducts().find(item => item.id === Number(input.dataset.product)); const quantity = Number(document.querySelector<HTMLInputElement>(`[data-quantity="${input.dataset.product}"]`)?.value || 1); return sum + (product ? product.getPrice() * quantity : 0); }, 0); modalTotal.textContent = money(total); });
$('#add-customer').addEventListener('click', () => { const input = $('#new-customer') as HTMLInputElement; if (!input.value.trim()) return showToast('Enter a customer name first.', 'warning'); const customer = restaurant.addCustomer(input.value.trim()); renderForm(); customerSelect.value = String(customer.id); input.value = ''; showToast('Customer added.'); });
$('#order-form').addEventListener('submit', event => { event.preventDefault(); const selections = [...document.querySelectorAll<HTMLInputElement>('[data-product]:checked')].map(input => ({ product: restaurant.getProducts().find(item => item.id === Number(input.dataset.product))!, quantity: Number(document.querySelector<HTMLInputElement>(`[data-quantity="${input.dataset.product}"]`)?.value || 0) })); const customer = restaurant.getCustomers().find(item => item.id === Number(customerSelect.value)); if (!customer) return showToast('Select a customer.', 'warning'); try { const order = restaurant.createOrder(customer, selections); orderDialog.close(); render(); showToast(`Order #${String(order.id).padStart(3, '0')} added to the rear.`); } catch (error) { showToast((error as Error).message, 'warning'); } });
queueList.addEventListener('click', event => { const target = event.target as HTMLElement; const orderId = Number(target.dataset.cancel); if (!orderId) return; const order = restaurant.cancel(orderId); if (order) { render(); showToast(`Order #${String(order.id).padStart(3, '0')} cancelled.`); } }); document.querySelectorAll<HTMLButtonElement>('.filter-button').forEach(button => button.addEventListener('click', () => { document.querySelector('.filter-button.active')?.classList.remove('active'); button.classList.add('active'); activeFilter = button.dataset.filter || 'all'; render(); }));
render();
