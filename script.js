import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, runTransaction, collection, addDoc, setDoc, getDoc, updateDoc, query, where, orderBy, onSnapshot, serverTimestamp, arrayUnion } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyA3791bmrnPMVW5OX8tOCL0CZg0ejlrgEY",
    authDomain: "media-crack-c24ab.firebaseapp.com",
    projectId: "media-crack-c24ab",
    storageBucket: "media-crack-c24ab.firebasestorage.app",
    messagingSenderId: "731097552404",
    appId: "1:731097552404:web:450f3b5ea584b69f587901"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

let miID = localStorage.getItem('chat_id_pro');
let mode = ""; 
let salaActual = "";
let unsubscribeChat = null;
let unsubscribeReq = null;

const homeScreen = document.getElementById('home-screen');
const chatScreen = document.getElementById('chat-screen');
const inputContainer = document.getElementById('input-container');
const targetInput = document.getElementById('target-id');
const btnStart = document.getElementById('btn-start');
const mensajesBox = document.getElementById('mensajes-box');

async function initApp() {
    if (!miID) {
        const counterRef = doc(db, "config", "userCounter");
        miID = await runTransaction(db, async (t) => {
            const s = await t.get(counterRef);
            const n = (s.exists() ? s.data().count : 0) + 1;
            t.set(counterRef, { count: n });
            return n;
        });
        localStorage.setItem('chat_id_pro', miID);
    }
    document.getElementById('my-generated-id').innerText = `#${miID}`;
}

function setMode(m, txt, ph) {
    mode = m;
    inputContainer.classList.remove('hidden');
    document.getElementById('input-instruction').innerText = txt;
    targetInput.placeholder = ph;
    targetInput.focus();
}

document.getElementById('card-private').onclick = () => setMode('private', 'CHAT PRIVADO', 'ID del usuario');
document.getElementById('card-join-group').onclick = () => setMode('join', 'UNIRSE A GRUPO', 'Nombre del grupo');
document.getElementById('card-create-group').onclick = () => setMode('create', 'CREAR GRUPO', 'Nombre del grupo');

btnStart.onclick = async () => {
    const val = targetInput.value.trim().toLowerCase();
    if (!val) return;

    if (mode === 'private') {
        const ids = [miID.toString(), val].sort();
        salaActual = `pvt-${ids[0]}-${ids[1]}`;
        abrirChat(`Privado con #${val}`);
    } 
    else if (mode === 'create') {
        salaActual = `grp-${val}`;
        await setDoc(doc(db, "grupos", salaActual), { nombre: val, admin: miID.toString(), miembros: [miID.toString()] });
        abrirChat(`Admin: #${miID} (Sala: ${val})`); // CORREGIDO: Muestra tu ID
    } 
    else if (mode === 'join') {
        salaActual = `grp-${val}`;
        const gDoc = await getDoc(doc(db, "grupos", salaActual));
        if (!gDoc.exists()) return alert("El grupo no existe.");
        
        if (gDoc.data().miembros.includes(miID.toString())) {
            abrirChat(`Grupo: ${val}`);
        } else {
            await setDoc(doc(db, "solicitudes", `${miID}-${val}`), { user: miID, sala: salaActual, status: "pending" });
            alert("Solicitud enviada.");
        }
    }
};

function abrirChat(titulo) {
    homeScreen.classList.add('hidden');
    chatScreen.classList.remove('hidden');
    document.getElementById('chat-title').innerText = titulo;
    conectar();
    if (salaActual.startsWith('grp-')) revisarAdmin();
}

function conectar() {
    if (unsubscribeChat) unsubscribeChat();
    const q = query(collection(db, "mensajes_v5"), where("sala", "==", salaActual), orderBy("fecha", "asc"));
    
    unsubscribeChat = onSnapshot(q, (snap) => {
        const idsEnPantalla = Array.from(mensajesBox.children).map(c => c.dataset.id);
        snap.forEach(d => {
            if (!idsEnPantalla.includes(d.id)) {
                const m = d.data();
                const isMe = m.autor == miID;
                const div = document.createElement('div');
                div.className = `msg-wrapper ${isMe ? 'me' : 'others'}`;
                div.dataset.id = d.id;
                div.innerHTML = `<small style="font-size:0.6rem; opacity:0.6;">#${m.autor}</small><br>${m.texto}`;
                mensajesBox.appendChild(div);
                div.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
}

function revisarAdmin() {
    onSnapshot(doc(db, "grupos", salaActual), (d) => {
        if (d.exists() && d.data().admin == miID.toString()) {
            document.getElementById('admin-panel').classList.remove('hidden');
            const qReq = query(collection(db, "solicitudes"), where("sala", "==", salaActual), where("status", "==", "pending"));
            if (unsubscribeReq) unsubscribeReq();
            unsubscribeReq = onSnapshot(qReq, (snap) => {
                const list = document.getElementById('requests-list');
                list.innerHTML = "";
                snap.forEach(ds => {
                    const r = ds.data();
                    const item = document.createElement('div');
                    item.className = "request-item";
                    item.innerHTML = `<span>#${r.user}</span> <button class="btn-acc">Aceptar</button>`;
                    item.querySelector('button').onclick = () => aceptarUser(ds.id, r.user);
                    list.appendChild(item);
                });
            });
        }
    });
}

async function aceptarUser(sid, uid) {
    await updateDoc(doc(db, "grupos", salaActual), { miembros: arrayUnion(uid.toString()) });
    await updateDoc(doc(db, "solicitudes", sid), { status: "accepted" });
}

document.getElementById('btn-enviar').onclick = async () => {
    const inp = document.getElementById('input-mensaje');
    const icon = document.querySelector('#btn-enviar i');
    if (!inp.value.trim()) return;

    icon.classList.add('fly-icon');
    setTimeout(() => icon.classList.remove('fly-icon'), 400);

    await addDoc(collection(db, "mensajes_v5"), { texto: inp.value, autor: miID, sala: salaActual, fecha: serverTimestamp() });
    inp.value = "";
};

document.getElementById('btn-back').onclick = () => location.reload();

initApp();