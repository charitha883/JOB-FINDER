
// ===== NovaForge Preview Guard =====
const IS_PREVIEW = window.location.protocol === "about:";
if (IS_PREVIEW) {
  console.warn("Preview mode active: backend calls disabled");
}

// Backend API Endpoints (for demonstration)
        const API_BASE_URL = 'http://localhost:5001/api';

        // --- Utility Functions ---
        function getAuthToken() {
            return localStorage.getItem('authToken');
        }

        function setAuthToken(token) {
            localStorage.setItem('authToken', token);
        }

        function removeAuthToken() {
            localStorage.removeItem('authToken');
        }

        function getUserData() {
            try {
                const userData = localStorage.getItem('userData');
                return userData ? JSON.parse(userData) : null;
            } catch (e) {
                console.error("Failed to parse user data from localStorage", e);
                return null;
            }
        }

        function setUserData(data) {
            localStorage.setItem('userData', JSON.stringify(data));
        }

        function removeUserData() {
            localStorage.removeItem('userData');
        }

        // --- API Helper for resilient fetch logic ---
        async function fetchApi(url, method = 'GET', body = null, authRequired = false) {
            const options = {
                method,
                headers: {
                    'Content-Type': 'application/json',
                },
            };

            if (authRequired) {
                const token = getAuthToken();
                if (!token) {
                    console.error('Authentication token not found.');
                    return { success: false, message: 'Authentication required.' };
                }
                options.headers['Authorization'] = `Bearer ${token}`;
            }

            if (body) {
                options.body = JSON.stringify(body);
            }

            try {
                const response = await fetch(`${API_BASE_URL}${url}`, options);
                const data = await response.json();

                if (!response.ok) {
                    // Handle specific error codes or messages from the backend
                    const errorMessage = data.message || `API error: ${response.status} ${response.statusText}`;
                    console.error('API call failed:', errorMessage, data);
                    return { success: false, message: errorMessage, status: response.status, data: data };
                }

                return { success: true, data: data };

            } catch (error) {
                console.error('Network or parsing error:', error);
                return { success: false, message: `Network error: ${error.message}` };
            }
        }

        // --- UI State Management ---
        function showMessage(elementId, message, type) {
            const element = document.getElementById(elementId);
            if (element) {
                element.textContent = message;
                element.className = `message ${type}`;
                element.style.display = 'block';
            }
        }

        function hideMessage(elementId) {
            const element = document.getElementById(elementId);
            if (element) {
                element.style.display = 'none';
                element.textContent = '';
            }
        }

        function setLoadingState(formId, isLoading) {
            const form = document.getElementById(formId);
            if (form) {
                form.setAttribute('data-loading', isLoading ? 'true' : 'false');
                const submitButton = form.querySelector('button[type="submit"]');
                if (submitButton) {
                    submitButton.disabled = isLoading;
                }
            }
        }

        // --- Modals ---
        function openModal(modalId) {
            document.getElementById(modalId).classList.add('active');
            document.body.style.overflow = 'hidden'; // Prevent scrolling
            if (modalId === 'profile-modal') {
                loadProfileData();
            }
        }

        function closeModal(modalId) {
            document.getElementById(modalId).classList.remove('active');
            document.body.style.overflow = ''; // Restore scrolling
            // Clear any messages when closing modals
            hideMessage('login-message');
            hideMessage('signup-message');
            hideMessage('profile-message');
        }

        // Close modal on outside click
        document.addEventListener('click', (event) => {
            document.querySelectorAll('.modal-overlay.active').forEach(modal => {
                if (event.target === modal) {
                    closeModal(modal.id);
                }
            });
        });

        // Close modal on escape key
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                document.querySelectorAll('.modal-overlay.active').forEach(modal => {
                    closeModal(modal.id);
                });
            }
        });


        // --- Authentication & Profile Logic ---
        async function handleSignup(event) {
            event.preventDefault();
            hideMessage('signup-message');
            setLoadingState('signup-form', true);

            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;
            const confirmPassword = document.getElementById('signup-confirm-password').value;

            if (password !== confirmPassword) {
                showMessage('signup-message', 'Passwords do not match.', 'error');
                setLoadingState('signup-form', false);
                return;
            }

            const result = await fetchApi('/auth/signup', 'POST', { email, password });

            if (result.success) {
                showMessage('signup-message', 'Signup successful! Please login.', 'success');
                // Optionally auto-login or redirect to login
                document.getElementById('signup-form').reset();
                setTimeout(() => {
                    closeModal('signup-modal');
                    openModal('login-modal');
                }, 1500);
            } else {
                showMessage('signup-message', result.message || 'Signup failed. Please try again.', 'error');
            }
            setLoadingState('signup-form', false);
        }

        async function handleLogin(event) {
            event.preventDefault();
            hideMessage('login-message');
            setLoadingState('login-form', true);

            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            const result = await fetchApi('/auth/login', 'POST', { email, password });

            if (result.success && result.data.token) {
                setAuthToken(result.data.token);
                await fetchAndSetUserProfile(); // Fetch user profile after login
                showMessage('login-message', 'Login successful!', 'success');
                document.getElementById('login-form').reset();
                setTimeout(() => {
                    closeModal('login-modal');
                }, 1000); // Close after showing success message briefly
            } else {
                showMessage('login-message', result.message || 'Login failed. Invalid credentials.', 'error');
            }
            setLoadingState('login-form', false);
        }

        async function fetchAndSetUserProfile() {
            const result = await fetchApi('/auth/me', 'GET', null, true);
            if (result.success) {
                setUserData(result.data);
                updateAuthUI();
                console.log('User profile loaded:', result.data);
            } else {
                console.error('Failed to fetch user profile:', result.message);
                removeAuthToken(); // Clear token if it's invalid
                removeUserData();
                updateAuthUI();
            }
        }

        function handleLogout() {
            removeAuthToken();
            removeUserData();
            updateAuthUI();
            closeModal('profile-modal');
            console.log('User logged out.');
        }

        async function loadProfileData() {
            const user = getUserData();
            if (user) {
                document.getElementById('profile-form-avatar').src = user.avatar || 'https://i.pravatar.cc/150?img=68';
                document.getElementById('profile-name-input').value = user.name || '';
                document.getElementById('profile-email-input').value = user.email || '';
                document.getElementById('profile-title-input').value = user.jobTitle || '';
                document.getElementById('profile-bio-input').value = user.bio || '';
            } else {
                showMessage('profile-message', 'Could not load profile data. Please login again.', 'error');
            }
        }

        async function handleProfileUpdate(event) {
            event.preventDefault();
            hideMessage('profile-message');
            setLoadingState('profile-form', true);

            const name = document.getElementById('profile-name-input').value;
            const jobTitle = document.getElementById('profile-title-input').value;
            const bio = document.getElementById('profile-bio-input').value;
            const avatar = document.getElementById('profile-form-avatar').src; // Simplistic avatar update for demo

            const updateData = { name, jobTitle, bio, avatar };

            const result = await fetchApi('/auth/profile', 'PUT', updateData, true);

            if (result.success) {
                setUserData(result.data); // Update local storage with new data
                updateAuthUI(); // Update UI with new data
                showMessage('profile-message', 'Profile updated successfully!', 'success');
            } else {
                showMessage('profile-message', result.message || 'Failed to update profile.', 'error');
            }
            setLoadingState('profile-form', false);
        }

        // --- UI Updates based on Auth State ---
        function updateAuthUI() {
            const authToken = getAuthToken();
            const userData = getUserData();
            const authButtons = document.getElementById('auth-buttons');
            const profileMenu = document.getElementById('profile-menu');
            const profileAvatar = document.getElementById('profile-avatar');
            const profileName = document.getElementById('profile-name');

            if (authToken && userData) {
                authButtons.style.display = 'none';
                profileMenu.style.display = 'flex';
                profileName.textContent = userData.name || userData.email.split('@')[0];
                profileAvatar.src = userData.avatar || 'https://i.pravatar.cc/150?img=68';
            } else {
                authButtons.style.display = 'flex';
                profileMenu.style.display = 'none';
            }
        }

        // --- Job Search and Detail Logic ---
        function handleJobSearch() {
            const searchTerm = document.getElementById('job-search-input').value.toLowerCase();
            const jobCards = document.querySelectorAll('.job-grid .job-card');

            jobCards.forEach(card => {
                const title = card.querySelector('h3').textContent.toLowerCase();
                const company = card.querySelector('.company').textContent.toLowerCase();
                const location = card.querySelector('.location').textContent.toLowerCase();
                const description = card.querySelector('.description').textContent.toLowerCase();

                if (title.includes(searchTerm) || company.includes(searchTerm) || location.includes(searchTerm) || description.includes(searchTerm)) {
                    card.style.display = 'flex';
                } else {
                    card.style.display = 'none';
                }
            });
            // In a real app, this would trigger an API call to search jobs.
            console.log('Searching for:', searchTerm);
        }

        const sampleJobs = {
            1: {
                title: "Senior Software Engineer",
                company: "Tech Solutions Inc.",
                location: "Remote, USA",
                salary: "$120,000 - $150,000 / year",
                type: "Full-time",
                experience: "5+ years",
                posted: "2 days ago",
                description: `We are seeking a highly motivated and experienced Senior Software Engineer to join our growing team. You will be responsible for designing, developing, and maintaining high-performance, scalable web applications. This role requires strong proficiency in modern web technologies and a passion for building great products.
                <h4>Responsibilities:</h4>
                <ul>
                    <li>Lead the design and implementation of new features and services.</li>
                    <li>Collaborate with product managers, designers, and other engineers.</li>
                    <li>Write clean, maintainable, and efficient code.</li>
                    <li>Participate in code reviews and mentor junior engineers.</li>
                    <li>Contribute to architectural decisions and system design.</li>
                </ul>
                <h4>Requirements:</h4>
                <ul>
                    <li>Bachelor's degree in Computer Science or related field.</li>
                    <li>5+ years of professional experience in software development.</li>
                    <li>Strong proficiency in JavaScript, Node.js, and React.</li>
                    <li>Experience with cloud platforms (AWS, Azure, GCP).</li>
                    <li>Solid understanding of database systems (SQL and NoSQL).</li>
                </ul>`
            },
            2: {
                title: "Product Designer (UI/UX)",
                company: "Creative Minds Agency",
                location: "New York, NY",
                salary: "$90,000 - $110,000 / year",
                type: "Full-time",
                experience: "3+ years",
                posted: "5 days ago",
                description: `Creative Minds Agency is looking for a talented Product Designer to create intuitive and aesthetically pleasing user experiences. You will work closely with our product and engineering teams to translate concepts into reality.
                <h4>Responsibilities:</h4>
                <ul>
                    <li>Conduct user research and usability testing.</li>
                    <li>Create wireframes, prototypes, and high-fidelity mockups.</li>
                    <li>Design intuitive user interfaces for web and mobile applications.</li>
                    <li>Collaborate with developers to ensure design integrity.</li>
                    <li>Maintain and evolve our design system.</li>
                </ul>
                <h4>Requirements:</h4>
                <ul>
                    <li>3+ years of experience in UI/UX design.</li>
                    <li>Proficiency with design tools like Figma, Sketch, or Adobe XD.</li>
                    <li>Strong portfolio showcasing your design process and visual skills.</li>
                    <li>Understanding of responsive design principles.</li>
                    <li>Excellent communication and collaboration skills.</li>
                </ul>`
            },
            3: {
                title: "Digital Marketing Specialist",
                company: "Growth Engines LLC",
                location: "San Francisco, CA",
                salary: "$70,000 - $90,000 / year",
                type: "Full-time",
                experience: "2+ years",
                posted: "1 week ago",
                description: `Growth Engines LLC seeks a dynamic Digital Marketing Specialist to develop and execute innovative digital marketing campaigns. You will play a key role in increasing brand awareness and driving customer acquisition.
                <h4>Responsibilities:</h4>
                <ul>
                    <li>Manage and optimize PPC campaigns across various platforms.</li>
                    <li>Develop and implement SEO strategies to improve organic rankings.</li>
                    <li>Create engaging content for social media and email marketing.</li>
                    <li>Analyze campaign performance and generate reports.</li>
                    <li>Stay up-to-date with digital marketing trends and best practices.</li>
                </ul>
                <h4>Requirements:</h4>
                <ul>
                    <li>Bachelor's degree in Marketing or a related field.</li>
                    <li>2+ years of experience in digital marketing.</li>
                    <li>Proficiency with Google Ads, Google Analytics, and SEO tools.</li>
                    <li>Strong understanding of social media marketing.</li>
                    <li>Excellent written and verbal communication skills.</li>
                </ul>`
            },
            4: {
                title: "Data Scientist",
                company: "Data Insights Corp.",
                location: "Boston, MA",
                salary: "$110,000 - $140,000 / year",
                type: "Full-time",
                experience: "4+ years",
                posted: "1 day ago",
                description: `Data Insights Corp. is searching for a skilled Data Scientist to join our advanced analytics team. You will be responsible for collecting, analyzing, and interpreting large datasets to identify trends and provide actionable insights.
                <h4>Responsibilities:</h4>
                <ul>
                    <li>Develop and implement statistical models and machine learning algorithms.</li>
                    <li>Clean, transform, and analyze complex datasets.</li>
                    <li>Collaborate with business stakeholders to define problems and deliver solutions.</li>
                    <li>Present findings and recommendations to technical and non-technical audiences.</li>
                    <li>Contribute to the development of data infrastructure and tools.</li>
                </ul>
                <h4>Requirements:</h4>
                <ul>
                    <li>Master's or Ph.D. in a quantitative field (Statistics, Computer Science, etc.).</li>
                    <li>4+ years of experience as a Data Scientist.</li>
                    <li>Expertise in Python or R and relevant data science libraries.</li>
                    <li>Experience with SQL and big data technologies (e.g., Spark, Hadoop).</li>
                    <li>Strong understanding of statistical modeling, machine learning, and data visualization.</li>
                </ul>`
            }
        };

        function openJobDetailModal(jobId) {
            openModal('job-detail-modal');
            const job = sampleJobs[jobId];
            const detailTitle = document.getElementById('job-detail-title');
            const detailContent = document.getElementById('job-detail-content');
            const applyButton = document.getElementById('apply-now-btn');

            if (job) {
                detailTitle.textContent = job.title;
                detailContent.innerHTML = `
                    <div class="job-meta">
                        <div><i class="fas fa-building"></i> ${job.company}</div>
                        <div><i class="fas fa-map-marker-alt"></i> ${job.location}</div>
                        <div><i class="fas fa-dollar-sign"></i> ${job.salary}</div>
                        <div><i class="fas fa-clock"></i> ${job.type}</div>
                        <div><i class="fas fa-briefcase"></i> ${job.experience}</div>
                        <div><i class="fas fa-calendar-alt"></i> Posted ${job.posted}</div>
                    </div>
                    ${job.description}
                `;
                applyButton.onclick = () => handleApplyJob(jobId);
            } else {
                detailTitle.textContent = "Job Not Found";
                detailContent.innerHTML = "<p>Sorry, the details for this job could not be loaded.</p>";
                applyButton.onclick = () => alert('Please select a valid job to apply.');
            }
        }

        function handleApplyJob(jobId) {
            // In a real application, this would:
            // 1. Check if user is logged in. If not, prompt login.
            // 2. Make an API call to /api/applications/apply with job_id and user_id.
            // 3. Show success/failure message.
            if (!getAuthToken()) {
                alert('Please login to apply for jobs!');
                closeModal('job-detail-modal');
                openModal('login-modal');
                return;
            }
            alert(`Applying for Job ID: ${jobId}. (This would be an API call in a real app)`);
            closeModal('job-detail-modal');
        }

        // --- Other Interactions ---
        function setupHamburgerMenu() {
            const hamburger = document.getElementById('hamburger-menu');
            const navLinks = document.getElementById('nav-links');
            const authButtons = document.getElementById('auth-buttons');
            const profileMenu = document.getElementById('profile-menu'); // Assuming this also needs to toggle

            hamburger.addEventListener('click', () => {
                hamburger.classList.toggle('active');
                navLinks.classList.toggle('active');

                // Toggle auth buttons/profile menu visibility on mobile
                if (getAuthToken()) {
                    profileMenu.classList.toggle('active');
                } else {
                    authButtons.classList.toggle('active');
                }
            });

            // Close mobile menu when a link is clicked
            navLinks.querySelectorAll('a').forEach(link => {
                link.addEventListener('click', () => {
                    hamburger.classList.remove('active');
                    navLinks.classList.remove('active');
                    authButtons.classList.remove('active');
                    profileMenu.classList.remove('active');
                });
            });
        }

        function setupProfileDropdown() {
            const profileMenu = document.getElementById('profile-menu');
            const profileDropdown = document.getElementById('profile-dropdown');
            if (profileMenu && profileDropdown) {
                profileMenu.addEventListener('click', (event) => {
                    event.stopPropagation(); // Prevent document click from closing immediately
                    profileDropdown.classList.toggle('active');
                });

                document.addEventListener('click', (event) => {
                    if (!profileMenu.contains(event.target) && profileDropdown.classList.contains('active')) {
                        profileDropdown.classList.remove('active');
                    }
                });
            }
        }


        function setupFaqAccordion() {
            document.querySelectorAll('.faq-question').forEach(question => {
                question.addEventListener('click', () => {
                    const item = question.closest('.faq-item');
                    item.classList.toggle('active');
                });
            });
        }

        function setupContactForm() {
            document.getElementById('contact-form').addEventListener('submit', (event) => {
                event.preventDefault();
                alert('Message sent! (This would typically send an email via a backend service.)');
                event.target.reset();
            });
        }

        function setupAvatarUpload() {
            const avatarUpload = document.getElementById('profile-avatar-upload');
            const profileFormAvatar = document.getElementById('profile-form-avatar');
            if (avatarUpload && profileFormAvatar) {
                avatarUpload.addEventListener('change', (event) => {
                    const file = event.target.files[0];
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = (e) => {
                            profileFormAvatar.src = e.target.result;
                            // In a real app, this image would be uploaded to a server
                            // and the URL saved in the user's profile.
                            alert('Avatar preview updated. Remember to click "Update Profile" to save changes!');
                        };
                        reader.readAsDataURL(file);
                    }
                });
            }
        }


        // --- Event Listeners and Initial Setup ---
        document.addEventListener('DOMContentLoaded', () => {
            // Set current year in footer
            document.getElementById('current-year').textContent = new Date().getFullYear();

            // Set up forms
            document.getElementById('signup-form').addEventListener('submit', handleSignup);
            document.getElementById('login-form').addEventListener('submit', handleLogin);
            document.getElementById('profile-form').addEventListener('submit', handleProfileUpdate);

            // Fetch user profile on page load if token exists
            if (getAuthToken()) {
                fetchAndSetUserProfile();
            } else {
                updateAuthUI(); // Ensure correct UI if no token
            }

            // Setup interactions
            setupHamburgerMenu();
            setupProfileDropdown();
            setupFaqAccordion();
            setupContactForm();
            setupAvatarUpload();
        });


        /*
        --- Backend API Endpoints (Commented for reference) ---

        // Basic Database Schema (Conceptual)
        // Users: {id, email, password_hash, name, jobTitle, bio, avatar, created_at, updated_at}
        // Companies: {id, name, description, website, logo_url, created_by_user_id, created_at}
        // Jobs: {id, company_id, title, description, location, salary_range, type, experience_level, posted_at, updated_at}
        // Applications: {id, job_id, user_id, status (pending, reviewed, accepted, rejected), resume_url, cover_letter_text, applied_at}
        // Admins: {id, user_id, permissions}

        // Authentication Routes:
        // POST /api/auth/signup
        //   Request: { email, password }
        //   Response: { message: "User created successfully", user: { id, email } } or { error: "..." }
        //   Logic: Hash password, save user to DB, return user info.

        // POST /api/auth/login
        //   Request: { email, password }
        //   Response: { message: "Login successful", token: "jwt_token", user: { id, email, name, ... } } or { error: "..." }
        //   Logic: Verify password, generate JWT, return token and basic user data.

        // GET /api/auth/me
        //   Headers: Authorization: Bearer <token>
        //   Response: { id, email, name, jobTitle, bio, avatar } or { error: "..." }
        //   Logic: Verify token, fetch full user profile.

        // PUT /api/auth/profile
        //   Headers: Authorization: Bearer <token>
        //   Request: { name, jobTitle, bio, avatar } (partial updates)
        //   Response: { message: "Profile updated", user: { ...updated_user_data... } } or { error: "..." }
        //   Logic: Verify token, update user data in DB, return updated user.

        // GET /api/data (for general data demo)
        //   Response: { message: "This is a public data endpoint for demonstration." }

        // Example interaction with /api/data (from a button or interaction)
        async function fetchDemoData() {
            const result = await fetchApi('/data');
            if (result.success) {
                console.log('Demo Data:', result.data.message);
                // Display message to user
            } else {
                console.error('Failed to fetch demo data:', result.message);
                // Display error to user
            }
        }
        */