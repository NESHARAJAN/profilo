document.addEventListener('DOMContentLoaded', function() {

    const API_BASE = '/api'; // This is the only line that was changed
    const TOKEN_KEY = 'profilo_jwt';
    let authToken = localStorage.getItem(TOKEN_KEY) || null;
    let currentUser = null;

    // --- FAKE DATA ---
    const mockDocuments = {
        marksheet: [
            { name: '10th_Marksheet.pdf', type: 'pdf', url: '#' },
            { name: '12th_Science.pdf', type: 'pdf', url: '#' },
            { name: 'Semester_1_Grades.jpg', type: 'image', url: 'https://placehold.co/600x400/3a3a50/e0e0e0?text=Semester+1+Grades' },
        ],
        personal: [
            { name: 'Birth_Certificate.pdf', type: 'pdf', url: '#' },
            { name: 'Passport_Photo.jpg', type: 'image', url: 'https://placehold.co/400x400/3a3a50/e0e0e0?text=Passport+Photo' },
            { name: 'Aadhaar_Card.pdf', type: 'pdf', url: '#' },
            { name: 'Resume_2024.pdf', type: 'pdf', url: '#' },
            { name: 'Coding_Certificate.jpg', type: 'image', url: 'https://placehold.co/600x400/3a3a50/e0e0e0?text=Certificate' },
        ],
        others: [
            { name: 'Internship_Offer.pdf', type: 'pdf', url: '#' },
            { name: 'Project_Synopsis.pdf', type: 'pdf', url: '#' },
        ]
    };

    // --- ELEMENT SELECTORS ---
    const loader = document.getElementById('loader');
    const loginPage = document.getElementById('login-page');
    const dashboardPage = document.getElementById('dashboard-page');
    const loginForm = document.getElementById('login-form');
    const logoutButton = document.getElementById('logout-button');
    const navLinks = document.querySelectorAll('.nav-link');
    const contentPages = document.querySelectorAll('.page-content');
    const headerTitle = document.getElementById('header-title');
    const actionButtons = document.querySelectorAll('.action-btn');
    const modal = document.getElementById('doc-viewer-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const closeModalBtn = document.querySelector('.close-modal-btn');
    const toggleRegister = document.getElementById('toggle-register')
    const nameRow = document.getElementById('name-row')
    const authSubmit = document.getElementById('auth-submit')
    const welcomeName = document.getElementById('welcome-name')

    const emailInput = document.getElementById('email')
    const passwordInput = document.getElementById('password')
    const nameInput = document.getElementById('name')

    const msInput = document.getElementById('marksheet-upload')
    const personalInput = document.getElementById('personal-upload')
    const othersInput = document.getElementById('others-upload')

    const bioFullname = document.getElementById('bio-fullname')
    const bioDob = document.getElementById('bio-dob')
    const bioPhone = document.getElementById('bio-phone')
    const bioEmail = document.getElementById('bio-email')
    const bioAddress = document.getElementById('bio-address')
    const bioSkills = document.getElementById('bio-skills')
    const bioSave = document.getElementById('bio-save')

    const grids = {
        marksheet: document.getElementById('marksheet-grid'),
        personal: document.getElementById('personal-grid'),
        others: document.getElementById('others-grid')
    }

    async function api(path, options={}){
        const headers = options.headers || {}
        if(authToken) headers['Authorization'] = `Bearer ${authToken}`
        if(!(options.body instanceof FormData)) headers['Content-Type'] = headers['Content-Type'] || 'application/json'
        const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
        if(!res.ok){
            const err = await res.json().catch(()=>({ error: 'Request failed' }))
            throw new Error(err.error || 'Request failed')
        }
        const ct = res.headers.get('content-type') || ''
        if(ct.includes('application/json')) return res.json()
        return res
    }

    async function tryResume(){
        if(!authToken) return false
        try{
            const { user, bio } = await api('/auth/me')
            currentUser = user
            welcomeName.textContent = `Welcome, ${user.name}`
            emailInput.value = user.email
            bioEmail.value = user.email
            applyBio(bio)
            loginPage.classList.add('hidden')
            dashboardPage.classList.remove('hidden')
            await refreshAll()
            return true
        }catch(e){
            localStorage.removeItem(TOKEN_KEY)
            authToken = null
            return false
        }
    }

    function applyBio(bio){
        bioFullname.value = bio.fullname || ''
        bioDob.value = bio.dob || ''
        bioPhone.value = bio.phone || ''
        bioEmail.value = currentUser?.email || ''
        bioAddress.value = bio.address || ''
        bioSkills.value = bio.skills || ''
    }

    // --- FUNCTIONS ---

    function renderDocuments(documents, gridContainer) {
        gridContainer.innerHTML = ''; 
        if (documents.length === 0) {
            gridContainer.innerHTML = '<p>No documents in this category yet.</p>';
            return;
        }

        documents.forEach(doc => {
            const iconClass = doc.type === 'pdf' ? 'fas fa-file-pdf pdf' : (doc.type === 'image' ? 'fas fa-file-image image' : 'fas fa-file file');
            const card = document.createElement('div');
            card.className = 'document-card';
            card.innerHTML = `
                <i class="file-icon ${iconClass}"></i>
                <p class="file-name">${doc.name}</p>
                <div class="doc-actions">
                    <button class="view-btn" title="Preview"><i class="fas fa-eye"></i></button>
                    <button class="download-btn" title="Download"><i class="fas fa-download"></i></button>
                    <button class="rename-btn" title="Rename"><i class="fas fa-pen"></i></button>
                    <button class="delete-btn" title="Delete"><i class="fas fa-trash"></i></button>
                </div>
            `;
            gridContainer.appendChild(card);

            // Add event listener for viewing
            card.querySelector('.view-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                openModal(doc);
            });
            card.querySelector('.download-btn').addEventListener('click', async (e)=>{
                e.stopPropagation()
                const res = await api(`/documents/${doc.id}/download`)
                const blob = await res.blob()
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = doc.name
                document.body.appendChild(a)
                a.click()
                a.remove()
                URL.revokeObjectURL(url)
            })
            card.querySelector('.rename-btn').addEventListener('click', async (e)=>{
                e.stopPropagation()
                const name = prompt('New name', doc.name)
                if(!name) return
                await api(`/documents/${doc.id}`, { method: 'PUT', body: JSON.stringify({ name }) })
                await refreshAll()
            })
            card.querySelector('.delete-btn').addEventListener('click', async (e)=>{
                e.stopPropagation()
                if(!confirm('Delete this document?')) return
                await api(`/documents/${doc.id}`, { method: 'DELETE' })
                await refreshAll()
            })
        });
    }
    
    function openModal(doc) {
        modalTitle.textContent = doc.name;
        if (doc.type === 'image') {
            modalBody.innerHTML = `<img src="${doc.url}" alt="Preview of ${doc.name}">`;
        } else {
            modalBody.innerHTML = `<i class="fas fa-file-pdf"></i><p style="color: var(--text-secondary); margin-top: 15px;">PDF preview is not available in this demo. You can download the file.</p>`;
        }
        modal.classList.remove('hidden');
    }

    function closeModal() {
        modal.classList.add('hidden');
    }

    function switchPage(pageId) {
        contentPages.forEach(page => page.classList.add('hidden'));
        const targetPage = document.getElementById(`${pageId}-content`);
        if (targetPage) {
            targetPage.classList.remove('hidden');
        }

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.dataset.page === pageId) {
                link.classList.add('active');
                const span = link.querySelector('span');
                headerTitle.textContent = span ? span.textContent : 'Dashboard';
            }
        });
    }

    function animateCounters() {
        const counters = document.querySelectorAll('.stat-info h2');
        counters.forEach(counter => {
            const target = +counter.getAttribute('data-target');
            const speed = 200; // Lower is faster
            
            const updateCount = () => {
                const count = +counter.innerText;
                const increment = target / speed;
                
                if (count < target) {
                    counter.innerText = Math.ceil(count + increment);
                    setTimeout(updateCount, 10);
                } else {
                    counter.innerText = target;
                }
            };
            updateCount();
        });
    }


    // --- EVENT LISTENERS ---

    let isRegister = false
    toggleRegister.addEventListener('click', (e)=>{
        e.preventDefault()
        isRegister = !isRegister
        nameRow.classList.toggle('hidden', !isRegister)
        authSubmit.textContent = isRegister ? 'Create Account' : 'Login'
        toggleRegister.textContent = isRegister ? 'Have an account? Login' : 'New here? Create an account'
    })

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loader.style.display = 'flex';
        try{
            let data
            if(isRegister){
                data = await api('/auth/register', { method: 'POST', body: JSON.stringify({ email: emailInput.value.trim(), password: passwordInput.value, name: nameInput.value.trim() }) })
            } else {
                data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: emailInput.value.trim(), password: passwordInput.value }) })
            }
            authToken = data.token
            localStorage.setItem(TOKEN_KEY, authToken)
            currentUser = data.user
            welcomeName.textContent = `Welcome, ${currentUser.name}`
            bioEmail.value = currentUser.email
            loginPage.classList.add('hidden');
            dashboardPage.classList.remove('hidden');
            await refreshAll()
        }catch(err){
            showToast(err.message || 'Action failed', 'error')
        } finally {
            loader.style.display = 'none';
        }
    });

    logoutButton.addEventListener('click', () => {
        localStorage.removeItem(TOKEN_KEY)
        authToken = null
        currentUser = null
        dashboardPage.classList.add('hidden');
        loginPage.classList.remove('hidden');
    });

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchPage(link.dataset.page);
        });
    });
    
    actionButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            switchPage(button.dataset.page);
        });
    });
    
    closeModalBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // Drag and drop functionality for upload boxes
    document.querySelectorAll('.upload-box').forEach(box => {
        box.addEventListener('dragover', (e) => {
            e.preventDefault();
            box.classList.add('drag-over');
        });
        box.addEventListener('dragleave', () => {
            box.classList.remove('drag-over');
        });
        box.addEventListener('drop', (e) => {
            e.preventDefault();
            box.classList.remove('drag-over');
            const input = box.parentElement.querySelector('.file-input')
            if(input){ input.files = e.dataTransfer.files; handleUploadForInput(input) }
        });
    });

    async function handleUploadForInput(input){
        const category = input.id.split('-')[0] // marksheet | personal | others
        const files = Array.from(input.files)
        for(const file of files){
            const form = new FormData()
            form.append('file', file)
            form.append('category', category)
            await api('/documents', { method: 'POST', body: form })
        }
        await refreshAll()
        input.value = ''
    }

    msInput.addEventListener('change', ()=> handleUploadForInput(msInput))
    personalInput.addEventListener('change', ()=> handleUploadForInput(personalInput))
    othersInput.addEventListener('change', ()=> handleUploadForInput(othersInput))

    bioSave.addEventListener('click', async ()=>{
        try{
            await api('/bio', { method: 'PUT', body: JSON.stringify({
                fullname: bioFullname.value.trim(),
                dob: bioDob.value,
                phone: bioPhone.value.trim(),
                address: bioAddress.value.trim(),
                skills: bioSkills.value.trim()
            }) })
            showToast('Bio saved', 'success')
        }catch(e){ showToast(e.message, 'error') }
    })

    async function refreshAll(){
        // documents
        const { documents } = await api('/documents')
        const byCat = { marksheet: [], personal: [], others: [] }
        documents.forEach(d=> { if(byCat[d.category]) byCat[d.category].push(d) })
        renderDocuments(byCat.marksheet, grids.marksheet)
        renderDocuments(byCat.personal, grids.personal)
        renderDocuments(byCat.others, grids.others)

        // counters
        document.querySelector('#home-content .stat-info h2[data-target]')?.setAttribute('data-target', String(byCat.marksheet.length))
        document.querySelectorAll('#home-content .stat-info h2')[0].setAttribute('data-target', String(byCat.marksheet.length))
        document.querySelectorAll('#home-content .stat-info h2')[1].setAttribute('data-target', String(byCat.personal.length))
        document.querySelectorAll('#home-content .stat-info h2')[2].setAttribute('data-target', String(byCat.others.length))
        animateCounters()
        showToast('Data refreshed', 'success')
    }

    // Try resume session on load
    tryResume()

    // Toasts
    const toastContainer = document.getElementById('toast-container')
    function showToast(text, kind='success'){
        if(!toastContainer) return
        const el = document.createElement('div')
        el.className = `toast ${kind}`
        el.innerHTML = `<i class="fas ${kind==='success'?'fa-check-circle':'fa-circle-exclamation'}"></i><span>${text}</span>`
        toastContainer.appendChild(el)
        setTimeout(()=> { el.style.opacity='0'; setTimeout(()=> el.remove(), 300) }, 2500)
    }


    // --- INITIALIZATION ---
    window.addEventListener('load', () => {
        setTimeout(() => {
            loader.style.display = 'none';
        }, 500); // Simulate initial loading time
    });
    
    renderDocuments(mockDocuments.marksheet, document.getElementById('marksheet-grid'));
    renderDocuments(mockDocuments.personal, document.getElementById('personal-grid'));
    renderDocuments(mockDocuments.others, document.getElementById('others-grid'));
    
    switchPage('home');
});