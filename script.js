const firebaseConfig = {
  apiKey: "AIzaSyCI9StQpMJE6FGomsWwHQUFy9lbLND8rS4",
  authDomain: "estoque-controlespe10.firebaseapp.com",
  projectId: "estoque-controlespe10",
  storageBucket: "estoque-controlespe10.firebasestorage.app",
  messagingSenderId: "176683281524",
  appId: "1:176683281524:web:84a83870689d6bf777f521"
};

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { 
  getFirestore, collection, addDoc, doc, updateDoc, deleteDoc,
  query, orderBy, onSnapshot, serverTimestamp, increment 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Elementos
const telaLogin = document.getElementById("tela-login");
const telaLogada = document.getElementById("tela-logada");
const formLogin = document.getElementById("form-login");
const formProduto = document.getElementById("form-produto");
const formMov = document.getElementById("form-mov");
const btnLogin = document.getElementById("btn-login");
const btnSair = document.getElementById("btn-sair");
const erroLogin = document.getElementById("erro-login");
const infoUsuario = document.getElementById("info-usuario");
const listaProdutos = document.getElementById("lista-produtos");
const listaMov = document.getElementById("lista-movimentacoes");
const modal = document.getElementById("modal");

let usuarioAtual = null;

// ===== LOGIN =====
formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  erroLogin.textContent = "";
  btnLogin.disabled = true;
  btnLogin.textContent = "Entrando...";
  try {
    await signInWithEmailAndPassword(auth, 
      document.getElementById("email").value.trim(),
      document.getElementById("senha").value
    );
  } catch (err) {
    erroLogin.textContent = "E-mail ou senha incorretos.";
  } finally {
    btnLogin.disabled = false;
    btnLogin.textContent = "Entrar";
  }
});

btnSair.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    usuarioAtual = user;
    telaLogin.classList.add("escondido");
    telaLogada.classList.remove("escondido");
    infoUsuario.textContent = user.email;
    carregarProdutos();
    carregarMovimentacoes();
  } else {
    usuarioAtual = null;
    telaLogin.classList.remove("escondido");
    telaLogada.classList.add("escondido");
  }
});

// ===== CADASTRAR PRODUTO =====
formProduto.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btn-salvar-produto");
  btn.disabled = true;
  btn.textContent = "Salvando...";

  try {
    await addDoc(collection(db, "produtos"), {
      nome: document.getElementById("nome").value.trim(),
      codigo: document.getElementById("codigo").value.trim() || "",
      quantidade: Number(document.getElementById("quantidade").value) || 0,
      preco: Number(document.getElementById("preco").value) || 0,
      categoria: document.getElementById("categoria").value.trim() || "",
      criadoEm: serverTimestamp()
    });
    formProduto.reset();
  } catch (err) {
    alert("Erro ao salvar: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Salvar Produto";
  }
});

// ===== LISTAR PRODUTOS (ordem alfabética correta) =====
function carregarProdutos() {
  const q = query(collection(db, "produtos"), orderBy("nome"));
  onSnapshot(q, (snap) => {
    if (snap.empty) {
      listaProdutos.innerHTML = `<p class="vazio">Nenhum produto cadastrado.</p>`;
      return;
    }

    // Transforma em array e ordena ignorando maiúsculas/minúsculas
    const produtos = [];
    snap.forEach((docSnap) => {
      produtos.push({
        id: docSnap.id,
        ...docSnap.data()
      });
    });

    produtos.sort((a, b) => 
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" })
    );

    let html = `<table>
      <thead>
        <tr>
          <th>Produto</th>
          <th>Código</th>
          <th>Qtd</th>
          <th>Preço</th>
          <th>Ações</th>
        </tr>
      </thead>
      <tbody>`;

    produtos.forEach((p) => {
      const qtdClass = p.quantidade <= 5 ? "qtd baixa" : "qtd";
      html += `
        <tr>
          <td>${esc(p.nome)}</td>
          <td>${esc(p.codigo || "-")}</td>
          <td class="${qtdClass}">${p.quantidade}</td>
          <td>R$ ${(p.preco || 0).toFixed(2)}</td>
          <td class="acoes">
            <button class="verde" onclick="abrirMov('${p.id}', '${esc(p.nome)}', 'entrada')">Entrada</button>
            <button class="vermelho" onclick="abrirMov('${p.id}', '${esc(p.nome)}', 'saida')">Saída</button>
            <button class="cinza" onclick="apagarProduto('${p.id}', '${esc(p.nome)}')">Apagar</button>
          </td>
        </tr>`;
    });

    html += `</tbody></table>`;
    listaProdutos.innerHTML = html;
  });
}

// ===== MODAL ENTRADA / SAÍDA =====
window.abrirMov = (id, nome, tipo) => {
  document.getElementById("mov-produto-id").value = id;
  document.getElementById("mov-tipo").value = tipo;
  document.getElementById("mov-produto-nome").textContent = nome;
  document.getElementById("modal-titulo").textContent = tipo === "entrada" ? "Entrada de Estoque" : "Saída de Estoque";
  document.getElementById("mov-quantidade").value = "";
  document.getElementById("mov-obs").value = "";
  modal.classList.remove("escondido");
  modal.style.display = "flex";
};

document.getElementById("btn-cancelar-mov").addEventListener("click", () => {
  modal.classList.add("escondido");
  modal.style.display = "none";
});

formMov.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("mov-produto-id").value;
  const tipo = document.getElementById("mov-tipo").value;
  const qtd = Number(document.getElementById("mov-quantidade").value);
  const obs = document.getElementById("mov-obs").value.trim();
  const nome = document.getElementById("mov-produto-nome").textContent;

  if (qtd <= 0) return alert("Quantidade inválida");

  const btn = document.getElementById("btn-confirmar-mov");
  btn.disabled = true;

  try {
    const produtoRef = doc(db, "produtos", id);
    const valor = tipo === "entrada" ? qtd : -qtd;
    await updateDoc(produtoRef, {
      quantidade: increment(valor)
    });

    await addDoc(collection(db, "movimentacoes"), {
      produtoId: id,
      produtoNome: nome,
      tipo,
      quantidade: qtd,
      observacao: obs,
      usuario: usuarioAtual.email,
      criadoEm: serverTimestamp()
    });

    modal.classList.add("escondido");
    modal.style.display = "none";
  } catch (err) {
    alert("Erro: " + err.message);
  } finally {
    btn.disabled = false;
  }
});

// ===== APAGAR PRODUTO =====
window.apagarProduto = async (id, nome) => {
  const confirmacao = confirm(`Tem certeza que deseja apagar o produto "${nome}"?\n\nEssa ação não pode ser desfeita.`);
  if (!confirmacao) return;

  try {
    await deleteDoc(doc(db, "produtos", id));
  } catch (err) {
    alert("Erro ao apagar: " + err.message);
  }
};

// ===== HISTÓRICO =====
function carregarMovimentacoes() {
  const q = query(collection(db, "movimentacoes"), orderBy("criadoEm", "desc"));
  onSnapshot(q, (snap) => {
    if (snap.empty) {
      listaMov.innerHTML = `<p class="vazio">Nenhuma movimentação ainda.</p>`;
      return;
    }
    let html = "";
    let cont = 0;
    snap.forEach((docSnap) => {
      if (cont >= 15) return;
      cont++;
      const m = docSnap.data();
      const data = m.criadoEm?.toDate?.() 
        ? m.criadoEm.toDate().toLocaleString("pt-BR") 
        : "";
      const tipoClass = m.tipo === "entrada" ? "tipo-entrada" : "tipo-saida";
      const sinal = m.tipo === "entrada" ? "+" : "-";
      html += `
        <div class="mov">
          <span class="${tipoClass}">${sinal}${m.quantidade}</span> 
          <strong>${esc(m.produtoNome)}</strong>
          ${m.observacao ? ` — ${esc(m.observacao)}` : ""}
          <div style="color:#666;font-size:12px;margin-top:2px;">${data} • ${esc(m.usuario || "")}</div>
        </div>`;
    });
    listaMov.innerHTML = html;
  });
}

function esc(texto) {
  const d = document.createElement("div");
  d.textContent = texto || "";
  return d.innerHTML;
}