import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  query,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { db, isFirebaseConfigured } from "./firebase-config.js";

export const MENU_COLLECTION = "menu_items";
export const LOCAL_MENU_KEY = "nowar_gold_cloud_menu_v1";
export const MENU_SYNC_CHANNEL = "nowar_gold_menu_sync";
export const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80";

const syncChannel =
  typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(MENU_SYNC_CHANNEL) : null;

function notifyLocalListeners(items) {
  try {
    localStorage.setItem(LOCAL_MENU_KEY, JSON.stringify(items));
  } catch (err) {
    // تجاهل أخطاء التخزين المحلي إن وجدت
  }
  syncChannel?.postMessage({ type: "MENU_UPDATED", items });
  window.dispatchEvent(new CustomEvent("nowar:menu-updated", { detail: items }));
}

function readLocalMenu() {
  try {
    const raw = localStorage.getItem(LOCAL_MENU_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

async function fetchJsonMenu() {
  const paths = ["../data/menu.json", "./data/menu.json", "data/menu.json"];
  for (const path of paths) {
    try {
      const res = await fetch(path, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          return data;
        }
      }
    } catch (err) {
      // تجربة المسار التالي
    }
  }
  return [];
}

function normalizeItem(raw, fallbackId) {
  return {
    id: String(raw.id ?? fallbackId ?? Date.now()),
    name: String(raw.name || "").trim(),
    category: String(raw.category || "المقبلات").trim(),
    price: Number(raw.price) || 0,
    available: raw.available !== false,
    image: String(raw.image || "").trim() || FALLBACK_IMAGE,
    description: String(raw.description || "").trim(),
    orderIndex: Number(raw.orderIndex) || 0,
  };
}

/**
 * الاشتراك الحي لقراءة المنيو وتحديث الواجهة تلقائياً عند أي تعديل
 */
export function subscribeToMenu(onUpdate) {
  if (typeof onUpdate !== "function") return () => {};

  if (isFirebaseConfigured && db) {
    const colRef = collection(db, MENU_COLLECTION);
    const q = query(colRef, orderBy("orderIndex", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d, idx) =>
          normalizeItem({ id: d.id, ...d.data() }, d.id || idx + 1)
        );
        try {
          localStorage.setItem(LOCAL_MENU_KEY, JSON.stringify(items));
        } catch (err) {
          // تجاهل خطأ التخزين
        }
        onUpdate(items, { source: "firestore" });
      },
      async () => {
        const fallback = readLocalMenu() || (await fetchJsonMenu());
        onUpdate(
          fallback.map((item, idx) => normalizeItem(item, idx + 1)),
          { source: "fallback" }
        );
      }
    );

    return unsubscribe;
  }

  // وضع التطوير / العمل المحلي قبل ضبط مفاتيح Firebase
  (async () => {
    const cached = readLocalMenu();
    if (cached && cached.length > 0) {
      onUpdate(
        cached.map((item, idx) => normalizeItem(item, idx + 1)),
        { source: "local" }
      );
      return;
    }
    const jsonItems = await fetchJsonMenu();
    const normalized = jsonItems.map((item, idx) => normalizeItem(item, idx + 1));
    try {
      localStorage.setItem(LOCAL_MENU_KEY, JSON.stringify(normalized));
    } catch (err) {
      // تجاهل خطأ التخزين
    }
    onUpdate(normalized, { source: "json" });
  })();

  const handleStorage = (e) => {
    if (e.key === LOCAL_MENU_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (Array.isArray(parsed)) {
          onUpdate(
            parsed.map((item, idx) => normalizeItem(item, idx + 1)),
            { source: "storage-sync" }
          );
        }
      } catch (err) {
        // تجاهل خطأ التحليل
      }
    }
  };

  const handleBroadcast = (event) => {
    if (event.data?.type === "MENU_UPDATED" && Array.isArray(event.data.items)) {
      onUpdate(event.data.items, { source: "broadcast-sync" });
    }
  };

  const handleCustom = (event) => {
    if (Array.isArray(event.detail)) {
      onUpdate(event.detail, { source: "local-event" });
    }
  };

  window.addEventListener("storage", handleStorage);
  syncChannel?.addEventListener("message", handleBroadcast);
  window.addEventListener("nowar:menu-updated", handleCustom);

  return () => {
    window.removeEventListener("storage", handleStorage);
    syncChannel?.removeEventListener("message", handleBroadcast);
    window.removeEventListener("nowar:menu-updated", handleCustom);
  };
}

/**
 * إضافة صنف جديد إلى المنيو
 */
export async function addMenuItem(itemData) {
  const cleanItem = normalizeItem(
    {
      ...itemData,
      available: itemData.available !== false,
      orderIndex: Number(itemData.orderIndex) || Date.now(),
    },
    Date.now()
  );

  if (isFirebaseConfigured && db) {
    const docRef = await addDoc(collection(db, MENU_COLLECTION), {
      name: cleanItem.name,
      category: cleanItem.category,
      price: cleanItem.price,
      available: cleanItem.available,
      image: cleanItem.image,
      description: cleanItem.description,
      orderIndex: cleanItem.orderIndex,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...cleanItem, id: docRef.id };
  }

  const current = (readLocalMenu() || (await fetchJsonMenu())).map((item, idx) =>
    normalizeItem(item, idx + 1)
  );
  const nextList = [...current, cleanItem];
  notifyLocalListeners(nextList);
  return cleanItem;
}

/**
 * تعديل بيانات أو سعر أو حالة توفر صنف موجود
 */
export async function updateMenuItem(id, updates) {
  const cleanUpdates = { ...updates };
  if ("price" in cleanUpdates) {
    cleanUpdates.price = Number(cleanUpdates.price) || 0;
  }
  if ("available" in cleanUpdates) {
    cleanUpdates.available = Boolean(cleanUpdates.available);
  }

  if (isFirebaseConfigured && db) {
    const docRef = doc(db, MENU_COLLECTION, String(id));
    await updateDoc(docRef, {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
    return { id: String(id), ...cleanUpdates };
  }

  const current = (readLocalMenu() || []).map((item, idx) => normalizeItem(item, idx + 1));
  const nextList = current.map((item) =>
    String(item.id) === String(id) ? normalizeItem({ ...item, ...cleanUpdates }, item.id) : item
  );
  notifyLocalListeners(nextList);
  return { id: String(id), ...cleanUpdates };
}

/**
 * حذف صنف من المنيو
 */
export async function deleteMenuItem(id) {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, MENU_COLLECTION, String(id)));
    return true;
  }

  const current = (readLocalMenu() || []).map((item, idx) => normalizeItem(item, idx + 1));
  const nextList = current.filter((item) => String(item.id) !== String(id));
  notifyLocalListeners(nextList);
  return true;
}

/**
 * استيراد الـ 15 صنفاً من menu.json إلى Firestore لأول مرة (أو عند الحاجة)
 */
export async function seedMenuFromJson() {
  const jsonItems = await fetchJsonMenu();
  const normalized = jsonItems.map((item, idx) =>
    normalizeItem({ ...item, orderIndex: idx + 1 }, idx + 1)
  );

  if (isFirebaseConfigured && db) {
    const colRef = collection(db, MENU_COLLECTION);
    const existingSnap = await getDocs(colRef);
    const existingNames = new Set(
      existingSnap.docs.map((d) => String(d.data()?.name || "").trim())
    );

    let addedCount = 0;
    for (const item of normalized) {
      if (!existingNames.has(item.name)) {
        await addDoc(colRef, {
          name: item.name,
          category: item.category,
          price: item.price,
          available: item.available,
          image: item.image,
          description: item.description,
          orderIndex: item.orderIndex,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedCount += 1;
      }
    }
    return { addedCount, totalJson: normalized.length };
  }

  notifyLocalListeners(normalized);
  return { addedCount: normalized.length, totalJson: normalized.length };
}