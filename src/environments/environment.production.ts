/** Config de producción: la Cloud Function `api` de farma-jyv. */
export const environment = {
    production: true,
    useEmulators: false,
    apiBaseUrl: 'https://us-central1-farma-jyv.cloudfunctions.net/api/v1',
    primeNgLicense:
        'eyJpZCI6ImIyYTFiMmZkLWVjYzItNDMxNi1iZGU2LTJhOWE1YTg0YTg5MyIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODU1NDU5MTcsImV4cCI6MTgxNzA4MTkxN30.qU9mWYPh-N38tjPZluyU8GWqThw0DFVabnjlJf50TeU0aBBs8_dqlIBN7Mk5GSS-TfSPk-hxC0v-16yEhzehAQ',
    firebase: {
        apiKey: 'AIzaSyCDkNTzuKSvhXzC716e9fGjGSrk-BctJS0',
        authDomain: 'farma-jyv.firebaseapp.com',
        projectId: 'farma-jyv',
        storageBucket: 'farma-jyv.firebasestorage.app',
        messagingSenderId: '1066277823355',
        appId: '1:1066277823355:web:b475853699ef0d6cbb13de',
    },
};
