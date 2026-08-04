/**
 * Config de desarrollo. `apiBaseUrl` apunta al `dev-server` del backend
 * (`npm run dev` en backend-farma-jyv/functions, puerto 3000) con el prefijo
 * global `/v1` que monta Nest.
 */
export const environment = {
    production: false,
    apiBaseUrl: 'http://localhost:3000/v1',
    firebase: {
        apiKey: 'AIzaSyA-REEMPLAZAR',
        authDomain: 'farma-jyv.firebaseapp.com',
        projectId: 'farma-jyv',
        storageBucket: 'farma-jyv.firebasestorage.app',
        messagingSenderId: '000000000000',
        appId: '1:000000000000:web:0000000000000000000000',
    },
};
