/* --- SCRIPT FINAL Belle Rosé --- */
/* Imagens garantidas funcionando com <img> */

const PLANILHA_ITENS =
'https://docs.google.com/spreadsheets/d/e/2PACX-1vQepV4pSh5zB9fu1ekFm2KeHGTmpdl0RZJdnSmne5s6MKaN7uCFr75OpKWeQTHhX3AATxAM8xb6ypw4/pub?gid=176431191&single=true&output=csv';

const PLANILHA_CATEGORIAS =
'https://docs.google.com/spreadsheets/d/e/2PACX-1vQepV4pSh5zB9fu1ekFm2KeHGTmpdl0RZJdnSmne5s6MKaN7uCFr75OpKWeQTHhX3AATxAM8xb6ypw4/pub?gid=0&single=true&output=csv';

const KEY_PRODUCTS = 'br_products';
const KEY_CATEGORIES = 'br_categories';
const KEY_CART = 'br_cart';
const KEY_FAVORITES = 'br_favorites';

let produtos = [];
let categorias = [];
let categoriaAtivaId = null;

function formatarPreco(v) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
        .format(Number(v || 0));
}

function salvarLocal(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
function carregarLocal(k) { return JSON.parse(localStorage.getItem(k) || "[]"); }

function parseCSVLine(l) {
    const r = []; let c = ""; let q = false;
    for (const ch of l) {
        if (ch === '"') q = !q;
        else if (ch === ',' && !q) { r.push(c); c = ""; }
        else c += ch;
    }
    r.push(c);
    return r.map(s => s.replace(/^"|"$/g, '').trim());
}

function csvParaObjetos(txt) {
    const linhas = txt.trim().split(/\r?\n/);
    const header = parseCSVLine(linhas[0]);
    const arr = [];

    for (let i = 1; i < linhas.length; i++) {
        const vals = parseCSVLine(linhas[i]);
        const obj = {};
        header.forEach((h, j) => obj[h] = vals[j] || "");

        if (obj.preco)
            obj.preco = Number(String(obj.preco).replace(",", ".")) || 0;
        arr.push(obj);
    }
    return arr;
}

/* --- IMAGENS DRIVE 100% FUNCIONANDO --- */
function converterUrlParaImagem(url) {
    if (!url) return "sem-imagem.png";

    // extrai ID de qualquer link do Drive
    let match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (!match) return url;

    const id = match[1];

    // Thumbnail público universal
    return `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
}



/* --- Carregar planilhas --- */
async function carregarPlanilhas() {
    produtos = carregarLocal(KEY_PRODUCTS);
    categorias = carregarLocal(KEY_CATEGORIES);

    const [r1, r2] = await Promise.all([
        fetch(PLANILHA_ITENS),
        fetch(PLANILHA_CATEGORIAS)
    ]);

    produtos = csvParaObjetos(await r1.text());
    categorias = csvParaObjetos(await r2.text());

    salvarLocal(KEY_PRODUCTS, produtos);
    salvarLocal(KEY_CATEGORIES, categorias);
}

/* ---------------- HOME ---------------- */

function renderizarCategoriasIndex() {
    const nav = document.querySelector("nav.menu");
    if (!nav) return;

    nav.innerHTML = "";

    const a = document.createElement("a");
    a.textContent = "Todos";
    a.href = "#";
    if (!categoriaAtivaId) a.classList.add("active");
    a.onclick = e => {
        e.preventDefault();
        categoriaAtivaId = null;
        renderizarCategoriasIndex();
        renderizarProdutosIndex();
    };
    nav.appendChild(a);

    categorias.forEach(cat => {
        const el = document.createElement("a");
        el.textContent = cat.nome;
        el.href = "#";
        if (categoriaAtivaId === cat.id) el.classList.add("active");
        el.onclick = e => {
            e.preventDefault();
            categoriaAtivaId = cat.id;
            renderizarCategoriasIndex();
            renderizarProdutosIndex();
        };
        nav.appendChild(el);
    });
}

function renderizarProdutosIndex() {
    const grid = document.querySelector(".product-grid");
    if (!grid) return;
    grid.innerHTML = "";

    const lista = produtos.filter(
        p => !categoriaAtivaId || p.categoria_id === categoriaAtivaId
    );

    if (!lista.length) {
        grid.innerHTML = "<p style='text-align:center;color:#777;margin-top:20px;'>Nenhum produto.</p>";
        return;
    }

    lista.forEach(item => {
        const img = converterUrlParaImagem(item.imagem_url);

        const div = document.createElement("div");
        div.className = "product-item";

        div.innerHTML = `
            <img class="product-placeholder" src="${img}" 
                 alt="${item.nome}" style="width:100%;height:200px;object-fit:cover;border-radius:8px;">
            
            <div class="product-info">
                <div class="product-details">
                    <p>${item.nome}</p>
                    <p>${formatarPreco(item.preco)}</p>
                </div>
                <span class="heart" data-id="${item.id}">♡</span>
            </div>
        `;

        div.onclick = e => {
            if (e.target.classList.contains("heart")) return;
            window.location.href = `product.html?id=${item.id}`;
        };

        const heart = div.querySelector(".heart");
        heart.onclick = e => {
            e.stopPropagation();
            toggleFavorito(item.id, item);
            atualizarIconeFavorito(heart, item.id);
        };
        atualizarIconeFavorito(heart, item.id);

        grid.appendChild(div);
    });
}

/* ---------------- FAVORITOS ---------------- */

function toggleFavorito(id, prod) {
    const fav = carregarLocal(KEY_FAVORITES);
    const existe = fav.find(f => f.id === id);

    if (existe) salvarLocal(KEY_FAVORITES, fav.filter(f => f.id !== id));
    else {
        fav.push(prod);
        salvarLocal(KEY_FAVORITES, fav);
    }
}

function atualizarIconeFavorito(el, id) {
    const fav = carregarLocal(KEY_FAVORITES);
    el.textContent = fav.find(f => f.id === id) ? "❤️" : "♡";
}

function renderizarFavoritosPage() {
    const container = document.querySelector(".container");
    if (!container) return;

    container.querySelectorAll(".list-item").forEach(n => n.remove());

    const fav = carregarLocal(KEY_FAVORITES);

    if (!fav.length) {
        const p = document.createElement("p");
        p.style = "text-align:center;color:#777;margin-top:20px;";
        p.textContent = "Nenhum favorito.";
        container.appendChild(p);
        return;
    }

    fav.forEach(item => {
        const img = converterUrlParaImagem(item.imagem_url);

        const div = document.createElement("div");
        div.className = "list-item";

        div.innerHTML = `
            <img src="${img}" class="list-item-placeholder"
                 style="width:100%;height:120px;object-fit:cover;border-radius:6px;">

            <div class="list-item-details">
                <div class="list-item-info">
                    <p>${item.nome}</p>
                    <p>${formatarPreco(item.preco)}</p>
                </div>

                <div class="list-item-actions">
                    <button class="add">🛒</button>
                    <button class="rem">🗑</button>
                </div>
            </div>
        `;

        div.querySelector(".add").onclick = () => adicionarAoCarrinho(item.id, item);
        div.querySelector(".rem").onclick = () => {
            salvarLocal(KEY_FAVORITES, fav.filter(f => f.id !== item.id));
            renderizarFavoritosPage();
        };

        container.appendChild(div);
    });
}

/* ---------------- PRODUTO DETALHES ---------------- */

function initPaginaProduto() {
    const big = document.querySelector(".main-product-placeholder");
    const details = document.querySelector(".product-details");
    const fav = document.querySelector(".heart");
    const btnCart = document.querySelector(".primary-button");

    if (!big || !details) return;

    const id = new URLSearchParams(window.location.search).get("id");
    const item = produtos.find(p => p.id === id);

    if (!item) return;

    const img = converterUrlParaImagem(item.imagem_url);

    big.innerHTML = `
        <img src="${img}" 
             style="width:100%;height:300px;object-fit:contain;">
    `;

    const p = details.querySelectorAll("p");
    p[0].textContent = item.nome;
    p[1].textContent = formatarPreco(item.preco);

    if (fav) {
        fav.onclick = () => { toggleFavorito(item.id, item); atualizarIconeFavorito(fav, item.id); };
        atualizarIconeFavorito(fav, item.id);
    }

    btnCart.onclick = e => {
        e.preventDefault();
        adicionarAoCarrinho(item.id, item);
        window.location.href = "cart.html";
    };
}

/* ---------------- CARRINHO ---------------- */

function obterCarrinho() { return carregarLocal(KEY_CART); }
function salvarCarrinho(v) { salvarLocal(KEY_CART, v); }

function adicionarAoCarrinho(id, prod) {
    const cart = obterCarrinho();
    const ex = cart.find(i => i.id === id);
    if (ex) ex.quantidade++;
    else cart.push({ ...prod, quantidade: 1 });
    salvarCarrinho(cart);
}

function removerDoCarrinho(id) {
    salvarCarrinho(obterCarrinho().filter(i => i.id !== id));
}

function alterarQuantidade(id, q) {
    const cart = obterCarrinho();
    const item = cart.find(i => i.id === id);
    if (!item) return;

    if (q <= 0) removerDoCarrinho(id);
    else item.quantidade = q;

    salvarCarrinho(cart);
    renderizarCarrinhoPage();
}

function renderizarCarrinhoPage() {
    const container = document.querySelector(".container");
    if (!container) return;

    container.querySelectorAll(".list-item").forEach(n => n.remove());

    const cart = obterCarrinho();

    if (!cart.length) {
        const p = document.createElement("p");
        p.style = "text-align:center;color:#777;margin-top:20px;";
        p.textContent = "Carrinho vazio.";
        container.appendChild(p);
        return;
    }

    let total = 0;

    cart.forEach(item => {
        const img = converterUrlParaImagem(item.imagem_url);
        total += item.preco * item.quantidade;

        const div = document.createElement("div");
        div.className = "list-item";

        div.innerHTML = `
            <img src="${img}" 
                 style="width:100%;height:100px;object-fit:cover;border-radius:6px;">

            <div class="list-item-details">
                <div class="list-item-info">
                    <p>${item.nome}</p>
                    <p>${formatarPreco(item.preco)}</p>
                </div>

                <div class="list-item-actions">
                    <button class="menos">−</button>
                    <span>${item.quantidade}</span>
                    <button class="mais">+</button>
                    <button class="rmv">🗑</button>
                </div>
            </div>
        `;

        div.querySelector(".menos").onclick = () =>
            alterarQuantidade(item.id, item.quantidade - 1);

        div.querySelector(".mais").onclick = () =>
            alterarQuantidade(item.id, item.quantidade + 1);

        div.querySelector(".rmv").onclick = () => {
            removerDoCarrinho(item.id);
            renderizarCarrinhoPage();
        };

        container.appendChild(div);
    });

    const totalBox = document.querySelector(".total-summary");
    if (totalBox)
        totalBox.innerHTML = `
        <p>
            <span>Total:</span><br><br>
            <span>${formatarPreco(total)}</span>
        </p>`;
}

/* ---------------- INIT ---------------- */

document.addEventListener("DOMContentLoaded", async () => {
    await carregarPlanilhas();

    if (document.querySelector(".product-grid")) {
        renderizarCategoriasIndex();
        renderizarProdutosIndex();
    }

    if (document.querySelector(".main-product-placeholder"))
        initPaginaProduto();

    if (document.title.includes("Favoritos"))
        renderizarFavoritosPage();

    if (document.title.includes("Carrinho"))
        renderizarCarrinhoPage();
});
