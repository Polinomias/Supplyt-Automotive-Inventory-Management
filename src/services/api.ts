import { branches, paymentMethods, products, sales, taxes } from "../mock/data";
import type { Branch, PaymentMethod, Product, Sale, Tax, User } from "../types";

const wait = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

export const inventoryService = {
  async list(): Promise<Product[]> { await wait(); return [...products]; },
  async save(product: Product): Promise<Product> { await wait(); return product; },
  async remove(id: string): Promise<{ id: string }> { await wait(); return { id }; },
};

export const salesService = {
  async list(): Promise<Sale[]> { await wait(); return [...sales]; },
  async create(sale: Sale): Promise<Sale> { await wait(); return sale; },
};

export const settingsService = {
  async branches(): Promise<Branch[]> { await wait(); return [...branches]; },
  async taxes(): Promise<Tax[]> { await wait(); return [...taxes]; },
  async paymentMethods(): Promise<PaymentMethod[]> { await wait(); return [...paymentMethods]; },
};

/** Inicia sesión validando contra la base de usuarios guardada en el navegador. */
export const authService = {
  async login(email: string, password: string, users: User[]) {
    await wait(500);
    const target = email.trim().toLowerCase();
    const account = users.find((user) => user.email.trim().toLowerCase() === target);
    if (!account) throw new Error("Usuario no registrado");
    if (!account.password) throw new Error("La cuenta no tiene contraseña asignada");
    if (account.password !== password) throw new Error("Contraseña incorrecta");
    return account;
  },
};
