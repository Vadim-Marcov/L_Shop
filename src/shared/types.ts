export interface Product {
    id: string;
    title: string;
    description: string;
    price: number;
    category: string;
    inStock: boolean;
    count: number;
    image: string;
    tags: string[];
}

export type UserRole = 'user' | 'admin';

export interface User {
    id: string;
    email: string;
    password: string;
    role: UserRole;
}

export interface CartItem {
    product: Product;
    quantity: number;
}

export interface Cart {
    userId: string;
    items: CartItem[];
}

export interface Order {
    id: string;
    userId: string;
    items: CartItem[];
    totalPrice: number;
    date: string;
    status: 'pending' | 'completed';
    deliveryDetails: {
        phone: string;
        email: string;
        address: string;
        payment: string;
    };
}

export interface Review {
    id: string;
    productId: string;
    userId: string;
    userName: string;
    rating: number;
    comment: string;
    date: string;
}

export interface TagWeight {
    weight: number;
    lastInteraction: number;
}

export interface UserRecommendation {
    tags: Record<string, TagWeight>;
    likedProducts: string[];
    viewHistory: { productId: string; timestamp: number }[];
    lastVisit: number;
}
