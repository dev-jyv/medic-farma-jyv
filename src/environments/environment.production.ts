/** Config de producción: la Cloud Function `api` de farma-jyv. */
export const environment = {
    production: true,
    apiBaseUrl: 'https://us-central1-farma-jyv.cloudfunctions.net/api/v1',
    firebase: {
        apiKey: 'AIzaSyA-REEMPLAZAR',
        authDomain: 'farma-jyv.firebaseapp.com',
        projectId: 'farma-jyv',
        storageBucket: 'farma-jyv.firebasestorage.app',
        messagingSenderId: '000000000000',
        appId: '1:000000000000:web:0000000000000000000000',
    },
};
