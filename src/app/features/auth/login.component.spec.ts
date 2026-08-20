import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { LoginComponent } from './login.component';
import { SupabaseService } from '../../core/services/supabase.service';

describe('LoginComponent', () => {
    let component: LoginComponent;
    let supabaseMock: { signIn: jasmine.Spy; signUp: jasmine.Spy };
    let routerMock: { navigate: jasmine.Spy };

    beforeEach(() => {
        supabaseMock = {
            signIn: jasmine.createSpy('signIn').and.resolveTo(undefined),
            signUp: jasmine.createSpy('signUp').and.resolveTo(undefined),
        };
        routerMock = { navigate: jasmine.createSpy('navigate') };

        TestBed.configureTestingModule({
            imports: [LoginComponent],
            providers: [
                { provide: SupabaseService, useValue: supabaseMock },
                { provide: Router, useValue: routerMock },
            ],
        });

        const fixture = TestBed.createComponent(LoginComponent);
        component = fixture.componentInstance;
    });

    describe('sign-in', () => {
        it('rejects an empty email/password before calling signIn', async () => {
            component.email = '';
            component.password = '';

            await component.handleAuth();

            expect(supabaseMock.signIn).not.toHaveBeenCalled();
            expect(component.error).toBe('Please enter both email and password');
        });

        it('calls signIn and navigates to the dashboard on success', async () => {
            component.email = 'teacher@example.com';
            component.password = 'hunter22';

            await component.handleAuth();

            expect(supabaseMock.signIn).toHaveBeenCalledWith('teacher@example.com', 'hunter22');
            expect(routerMock.navigate).toHaveBeenCalledWith(['/dashboard']);
        });

        it('surfaces the thrown error message and stops loading on failure', async () => {
            supabaseMock.signIn.and.rejectWith(new Error('Invalid login credentials'));
            component.email = 'teacher@example.com';
            component.password = 'wrongpass';

            await component.handleAuth();

            expect(component.error).toBe('Invalid login credentials');
            expect(component.loading).toBeFalse();
        });
    });

    describe('sign-up', () => {
        beforeEach(() => {
            component.isSignUp = true;
        });

        it('rejects a password under 8 characters (regression test for the weak 6-char floor)', async () => {
            component.email = 'teacher@example.com';
            component.password = 'short1';
            component.confirmPassword = 'short1';

            await component.handleAuth();

            expect(supabaseMock.signUp).not.toHaveBeenCalled();
            expect(component.error).toBe('Password must be at least 8 characters');
        });

        it('accepts an 8-character password', async () => {
            component.email = 'teacher@example.com';
            component.password = 'eightch1';
            component.confirmPassword = 'eightch1';

            await component.handleAuth();

            expect(supabaseMock.signUp).toHaveBeenCalledWith('teacher@example.com', 'eightch1');
        });

        it('rejects mismatched passwords before calling signUp', async () => {
            component.email = 'teacher@example.com';
            component.password = 'password123';
            component.confirmPassword = 'password124';

            await component.handleAuth();

            expect(supabaseMock.signUp).not.toHaveBeenCalled();
            expect(component.error).toBe('Passwords do not match');
        });

        it('shows a success message and clears the form fields on successful signup', async () => {
            component.email = 'teacher@example.com';
            component.password = 'password123';
            component.confirmPassword = 'password123';

            await component.handleAuth();

            expect(component.successMessage).toContain('Account created');
            expect(component.email).toBe('');
            expect(component.password).toBe('');
            expect(component.confirmPassword).toBe('');
        });
    });

    describe('toggleSignUp', () => {
        it('clears errors and password fields when switching modes', () => {
            component.error = 'some error';
            component.password = 'abc';
            component.confirmPassword = 'abc';

            component.toggleSignUp();

            expect(component.isSignUp).toBeTrue();
            expect(component.error).toBe('');
            expect(component.password).toBe('');
            expect(component.confirmPassword).toBe('');
        });
    });
});
