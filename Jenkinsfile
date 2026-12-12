// AutoCare CI/CD with Jenkins (alternative to .github/workflows/preprod.yml; both deploy the
// same pre-prod, https://autocare.meninx.tech, with deploy/preprod/deploy.sh).
//
// A git push reaches Jenkins through the GitHub webhook (githubPush trigger), then:
// checkout, build, unit tests, integration tests, SonarQube + Quality Gate, package,
// Docker images, push to Docker Hub (build tag + latest), deploy, functional tests.
//
// Jenkins setup (server, credentials, webhook): deploy/jenkins/README.md
pipeline {
    agent any

    triggers {
        githubPush()
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
        timeout(time: 60, unit: 'MINUTES')
    }

    environment {
        // Java 25 for Maven (Jenkins itself runs on its own JDK).
        JAVA_HOME = '/opt/jdk-25'
        PATH = "/opt/jdk-25/bin:${env.PATH}"
        // Testcontainers starts its containers on the host Docker; reach them through the host.
        TESTCONTAINERS_HOST_OVERRIDE = 'host.docker.internal'
        MAVEN_ARGS = '-B -ntp'
        APP_URL = 'https://autocare.meninx.tech'
        DEPLOY_HOST = 'host.docker.internal'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                script {
                    env.GIT_SHORT = sh(script: 'git rev-parse --short=12 HEAD', returnStdout: true).trim()
                    // Immutable image tag: build number + commit.
                    env.IMAGE_TAG = "${env.BUILD_NUMBER}-${env.GIT_SHORT}"
                    currentBuild.description = env.IMAGE_TAG
                }
            }
        }

        stage('Build') {
            steps {
                dir('backend') {
                    sh 'chmod +x mvnw && ./mvnw clean compile test-compile'
                }
            }
        }

        stage('Unit tests') {
            steps {
                dir('backend') {
                    // JUnit 5 + Mockito, no Spring context, no Docker.
                    sh './mvnw test'
                }
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*.xml'
                }
            }
        }

        stage('Integration tests') {
            steps {
                dir('backend') {
                    // Failsafe runs the @Tag("integration") tests (Testcontainers, profile "test"),
                    // then JaCoCo merges unit + integration coverage and checks the 70 % minimum.
                    sh './mvnw verify -DskipUTs=true'
                }
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'backend/target/failsafe-reports/*.xml'
                    recordCoverage(tools: [[parser: 'JACOCO', pattern: 'backend/target/site/jacoco/jacoco.xml']],
                            id: 'jacoco', name: 'JaCoCo coverage', sourceCodeRetention: 'EVERY_BUILD')
                    publishHTML(target: [reportName: 'JaCoCo report', reportDir: 'backend/target/site/jacoco',
                                         reportFiles: 'index.html', keepAll: true, allowMissing: true,
                                         alwaysLinkToLastBuild: true])
                }
            }
        }

        stage('SonarQube analysis') {
            steps {
                dir('backend') {
                    withSonarQubeEnv('sonarqube') {
                        sh './mvnw sonar:sonar -Dsonar.projectKey=autocare-api -Dsonar.projectName="AutoCare API"'
                    }
                }
            }
        }

        stage('Quality Gate') {
            steps {
                timeout(time: 10, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }

        stage('Package') {
            steps {
                dir('backend') {
                    sh './mvnw package -DskipTests -Djacoco.skip=true'
                }
                archiveArtifacts artifacts: 'backend/target/autocare-api-*.jar', fingerprint: true
            }
        }

        stage('Build images') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER',
                                                  passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh '''
                        docker build -t "$DOCKERHUB_USER/autocare-api:$IMAGE_TAG" -t "$DOCKERHUB_USER/autocare-api:latest" backend
                        docker build -t "$DOCKERHUB_USER/autocare-web:$IMAGE_TAG" -t "$DOCKERHUB_USER/autocare-web:latest" frontend
                    '''
                }
            }
        }

        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER',
                                                  passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    sh '''
                        export DOCKER_CONFIG="$WORKSPACE/.docker"
                        echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USER" --password-stdin
                        for image in autocare-api autocare-web; do
                            docker push "$DOCKERHUB_USER/$image:$IMAGE_TAG"
                            docker push "$DOCKERHUB_USER/$image:latest"
                        done
                        docker logout
                    '''
                }
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub', usernameVariable: 'DOCKERHUB_USER',
                                                  passwordVariable: 'DOCKERHUB_TOKEN')]) {
                    // The release package is taken from the pushed images, so the server runs
                    // exactly what is on Docker Hub. Same layout as the GitHub Actions deploy.
                    sh '''
                        rm -rf release && mkdir -p release/api release/web release/ai-service
                        for image in api web; do
                            docker rm -f "extract-$image-$IMAGE_TAG" >/dev/null 2>&1 || true
                            docker create --name "extract-$image-$IMAGE_TAG" "$DOCKERHUB_USER/autocare-$image:$IMAGE_TAG" >/dev/null
                        done
                        docker cp "extract-api-$IMAGE_TAG:/app/app.jar" release/api/app.jar
                        docker cp "extract-web-$IMAGE_TAG:/usr/share/nginx/html/." release/web/
                        docker rm -f "extract-api-$IMAGE_TAG" "extract-web-$IMAGE_TAG" >/dev/null
                        cp -r ai-service/app ai-service/requirements.txt release/ai-service/
                        find release/ai-service -name '__pycache__' -prune -exec rm -rf {} +
                        cp deploy/preprod/ecosystem.config.cjs release/
                        echo "$GIT_COMMIT" > release/web/version.txt
                        tar -czf "release-$GIT_COMMIT.tar.gz" -C release .
                    '''
                }
                sshagent(credentials: ['preprod-ssh']) {
                    sh '''
                        ssh_opts="-o StrictHostKeyChecking=accept-new -o BatchMode=yes"
                        target="autocare@$DEPLOY_HOST"
                        scp $ssh_opts "release-$GIT_COMMIT.tar.gz" "$target:/opt/autocare/releases/"
                        scp $ssh_opts deploy/preprod/deploy.sh "$target:/opt/autocare/deploy.sh"
                        scp $ssh_opts deploy/preprod/docker-compose.yml "$target:/opt/autocare/infra/docker-compose.yml"
                        ssh $ssh_opts "$target" "bash /opt/autocare/deploy.sh '$GIT_COMMIT' '/opt/autocare/releases/release-$GIT_COMMIT.tar.gz'"
                    '''
                }
            }
        }

        stage('Functional tests') {
            steps {
                withCredentials([string(credentialsId: 'demo-password', variable: 'DEMO_PASSWORD')]) {
                    dir('backend') {
                        sh '''
                            for _ in $(seq 1 24); do
                                curl -fsS "$APP_URL/version.txt" | grep -q "$GIT_COMMIT" && break
                                sleep 5
                            done
                            ./mvnw test -Pfunctional -Dfunctional.baseUrl="$APP_URL/api" \
                                -Dfunctional.demoPassword="$DEMO_PASSWORD"
                        '''
                    }
                }
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'backend/target/surefire-reports/*Functional*.xml'
                }
            }
        }
    }

    post {
        success {
            echo "Deployed ${env.IMAGE_TAG} to ${env.APP_URL}"
        }
        always {
            sh 'rm -rf release release-*.tar.gz "$WORKSPACE/.docker" || true'
        }
    }
}
