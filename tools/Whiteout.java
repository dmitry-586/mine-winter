import java.awt.GraphicsEnvironment;
import java.io.*;
import java.net.*;
import java.nio.channels.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.*;
import javax.swing.*;
import static java.nio.charset.StandardCharsets.UTF_8;
import static java.nio.file.Files.*;

public class Whiteout {
    static final String SOURCE = "https://codeload.github.com/dmitry-586/mine-winter/zip/refs/heads/main";
    static final String STATE = ".whiteout-files";
    static boolean gui;
    static JFrame window;
    static JLabel message;
    static void status(String text) {
        System.out.println(text);
        if (gui) SwingUtilities.invokeLater(() -> message.setText(text));
    }
    static Path locate() throws IOException {
        String os = System.getProperty("os.name");
        Path home = Paths.get(System.getProperty("user.home"));
        boolean mac = os.startsWith("Mac");
        Path data = mac ? home.resolve("Library/Application Support") :
                os.startsWith("Windows") ? Paths.get(System.getenv("APPDATA")) : home;
        Path game = data.resolve(mac ? "minecraft" : ".minecraft");
        for (String folder : mac ? new String[]{"tlauncher", ".tlauncher"} : new String[]{".tlauncher", "tlauncher"}) {
            Path cfg = data.resolve(folder).resolve("tlauncher-2.0.properties");
            if (!isRegularFile(cfg)) continue;
            Properties props = new Properties();
            try (InputStream in = newInputStream(cfg)) { props.load(in); }
            String dir = props.getProperty("minecraft.gamedir", "").trim();
            if (!dir.isEmpty()) {
                Path configured = Paths.get(dir);
                if (configured.isAbsolute() && isDirectory(configured.resolve("versions"))) return configured;
                game = null;
                break;
            }
        }
        if (game != null && isDirectory(game.resolve("versions"))) return game;
        if (gui) {
            JFileChooser chooser = new JFileChooser(home.toFile());
            chooser.setDialogTitle("Выбери папку Minecraft, в которой есть versions");
            chooser.setFileSelectionMode(JFileChooser.DIRECTORIES_ONLY);
            if (chooser.showOpenDialog(null) == JFileChooser.APPROVE_OPTION)
                return chooser.getSelectedFile().toPath();
        }
        throw new IOException("Не нашёл папку Minecraft с versions. Запусти TLauncher один раз и закрой его.\n"
                + "При повторном запуске выбери папку Minecraft, в которой есть versions.");
    }

    static InputStream open(String url) throws IOException {
        HttpURLConnection conn = (HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(90000);
        conn.setRequestProperty("User-Agent", "WHITEOUT/1.0 (github.com/dmitry-586/mine-winter)");
        int code = conn.getResponseCode();
        if (code == 404) throw new FileNotFoundException(url);
        if (code != 200) throw new IOException("HTTP " + code + "  " + url);
        return new BufferedInputStream(conn.getInputStream());
    }
    static void copyLimited(InputStream in, OutputStream out, long limit) throws IOException {
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) != -1) {
            if ((limit -= n) < 0) throw new IOException("Файл больше ожидаемого размера");
            out.write(buf, 0, n);
        }
    }
    static String sha(Path p) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = newInputStream(p)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) != -1) md.update(buf, 0, n);
            }
            StringBuilder result = new StringBuilder();
            for (byte b : md.digest()) result.append(String.format("%02x", b));
            return result.toString();
        } catch (NoSuchAlgorithmException e) { throw new AssertionError(e); }
    }

    static void download(Path to, String[] row) throws IOException {
        String url = row[3];
        if (!url.matches("https://(mediafilez\\.forgecdn\\.net/files|cdn\\.modrinth\\.com/data|piston-data\\.mojang\\.com/v1/objects)/.+"))
            throw new IOException("Неизвестный источник " + url);
        long bytes = Long.parseLong(row[1]);
        if (bytes <= 0 || bytes > 512L*1024*1024) throw new IOException("Размер вне лимита " + row[0]);
        for (int attempt = 1; ; attempt++) {
            try {
                try (InputStream in = open(url); OutputStream out = newOutputStream(to)) {
                    copyLimited(in, out, bytes);
                }
                if (size(to) != bytes || !sha(to).equals(row[2])) throw new IOException("Ошибка SHA-256");
                return;
            } catch (IOException e) {
                if (attempt == 2 || Thread.currentThread().isInterrupted())
                    throw new IOException(row[0] + " — " + e.getMessage(), e);
            }
        }
    }

    // Only pack files can become installation targets. Never extract arbitrary ZIP paths.
    static void checkName(String name) throws IOException {
        boolean allowed = name.matches("mods/[^/]+\\.jar|WHITEOUT\\.(json|jar)|TLauncherAdditional\\.json|options\\.txt")
                || name.matches("config/.+\\.(toml|json|yaml|properties|txt)|kubejs/(data/.+\\.json|startup_scripts/.+\\.js)");
        if (!allowed || name.matches(".*[\\\\:*?\"<>|\\p{Cntrl}].*")) throw new IOException("Недопустимый путь " + name);
        for (String part : name.split("/")) {
            if (part.isEmpty() || part.endsWith(".") || part.endsWith(" ") ||
                    part.matches("(?i)(con|prn|aux|nul|com[0-9]|lpt[0-9])(\\..*)?"))
                throw new IOException("Недопустимое имя " + name);
        }
    }
    static Path target(Path base, String name) throws IOException {
        Path path = base;
        for (String part : name.split("/")) {
            path = path.resolve(part);
            if (isSymbolicLink(path) || (exists(path) && !path.toRealPath().startsWith(base)))
                throw new IOException("Ссылка за пределы профиля " + path);
        }
        if (exists(path) && !isRegularFile(path)) throw new IOException("Ожидался файл " + path);
        return path;
    }
    static Map<String,String> unpack(InputStream source, Path stage) throws IOException {
        Map<String,String> wanted = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        long remaining = 16*1024*1024;
        try (ZipInputStream zip = new ZipInputStream(source)) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                String filename = entry.getName();
                if (entry.isDirectory() || !filename.matches("[^/]+/pack/.+")) continue;
                String name = filename.substring(filename.indexOf('/')+6);
                boolean list = name.equals("downloads.tsv") || name.equals("legacy.tsv");
                if (!list) {
                    checkName(name);
                    if (name.endsWith(".jar")) throw new IOException("JAR внутри архива " + name);
                }
                Path file = stage.resolve(name);
                createDirectories(file.getParent());
                try (OutputStream out = newOutputStream(file, StandardOpenOption.CREATE_NEW)) {
                    copyLimited(zip, out, remaining);
                }
                remaining -= size(file);
                if (!list && wanted.put(name, sha(file)) != null) throw new IOException("Дубликат " + name);
            }
        }
        return wanted;
    }

    static Map<String,String> previous(Path file) throws IOException {
        Map<String,String> result = new LinkedHashMap<>();
        if (exists(file)) for (String line : readAllLines(file, UTF_8)) {
            String[] fields = line.split("\t");
            if (fields.length != 2 || !fields[1].matches("[0-9a-f]{64}"))
                throw new IOException("Повреждён список " + file);
            checkName(fields[0]);
            result.put(fields[0], fields[1]);
        }
        return result;
    }

    static boolean personal(String name) {
        return name.equals("options.txt") || name.endsWith("/client.toml") || name.endsWith("-client.toml");
    }

    static String sync(Path profile, Path temp, Path work, InputStream source) throws Exception {
        Path stage = createDirectory(temp.resolve("new"));
        Map<String,String> wanted = unpack(source, stage);
        Map<String,String[]> downloads = new LinkedHashMap<>();
        for (String line : readAllLines(stage.resolve("downloads.tsv"), UTF_8)) {
            String[] r = line.split("\t");
            checkName(r[0]);
            if (r.length != 4 || !r[0].endsWith(".jar") || !r[2].matches("[0-9a-f]{64}")
                    || wanted.put(r[0],r[2]) != null) throw new IOException("Ошибка downloads.tsv в " + r[0]);
            downloads.put(r[0],r);
        }
        if (!wanted.keySet().containsAll(Arrays.asList("WHITEOUT.jar","WHITEOUT.json","TLauncherAdditional.json"))
                || downloads.size() < 2) throw new IOException("Неполная сборка");
        Path state = target(profile, STATE);
        Map<String,String> old = previous(state);
        if (!exists(state)) old.putAll(previous(stage.resolve("legacy.tsv")));
        List<String> replace = new ArrayList<>(), remove = new ArrayList<>(), next = new ArrayList<>();
        List<String[]> queue = new ArrayList<>();
        for (String name : wanted.keySet()) {
            Path installed = target(profile, name);
            if (!personal(name)) next.add(name + "\t" + wanted.get(name));
            if (exists(installed) && (personal(name) || sha(installed).equals(wanted.get(name)))) continue;
            replace.add(name);
            if (downloads.containsKey(name)) queue.add(downloads.get(name));
        }
        for (String name : old.keySet()) {
            if (personal(name) || wanted.containsKey(name)) continue;
            Path p = target(profile,name);
            if (exists(p) && (exists(state) || sha(p).equals(old.get(name)))) remove.add(name);
        }
        if (!exists(state) || !readAllLines(state,UTF_8).equals(next)) {
            write(stage.resolve(STATE),next,UTF_8);
            replace.add(STATE);
        }
        long bytes = 0;
        for (String[] row : queue) bytes = Math.addExact(bytes, Long.parseLong(row[1]));
        long free = getFileStore(stage).getUsableSpace();
        if (free < bytes) throw new IOException("Недостаточно места для загрузки. Нужно " +
                ((bytes+1048575)/1048576) + " МБ, свободно " + (free/1048576) + " МБ.");
        String extra = "";
        if (isDirectory(profile.resolve("mods"))) {
            try (DirectoryStream<Path> mods = newDirectoryStream(profile.resolve("mods"),"*.jar")) {
                for (Path jar : mods) {
                    String name = "mods/" + jar.getFileName();
                    if (!wanted.containsKey(name) && !remove.contains(name))
                        extra += "\nЛичный мод оставлен в игре — " + jar.getFileName();
                }
            }
        }

        // All workers must finish before modifying the profile or cleaning up staging.
        createDirectories(stage.resolve("mods"));
        ExecutorService pool = Executors.newFixedThreadPool(5);
        try {
            CompletionService<String> results = new ExecutorCompletionService<>(pool);
            for (String[] r : queue) results.submit(() -> {
                download(stage.resolve(r[0]),r);
                return r[0];
            });
            for (int i=0; i<queue.size(); i++) {
                status("Загрузка файлов  " + i + " / " + queue.size());
                System.out.println(results.take().get());
            }
        } catch (ExecutionException e) {
            throw new IOException("Загрузка прервана. " + e.getCause().getMessage(),e);
        } finally {
            pool.shutdownNow();
            pool.awaitTermination(5, TimeUnit.MINUTES);
        }
        String result = "WHITEOUT • " + (downloads.size()-1) + " модов";
        if (replace.isEmpty() && remove.isEmpty()) return result + "\nОбновлений нет." + extra;
        status("Установка WHITEOUT");
        Path backup = work.resolve("backups").resolve(temp.getFileName());
        List<String> saved = new ArrayList<>(), added = new ArrayList<>();
        try {
            List<String> changes = new ArrayList<>(remove);
            changes.addAll(replace);
            for (String name : changes) {
                Path p = target(profile, name);
                if (exists(p)) {
                    createDirectories(backup.resolve(name).getParent());
                    move(p, backup.resolve(name));
                    saved.add(name);
                }
                if (replace.contains(name)) {
                    createDirectories(p.getParent());
                    move(stage.resolve(name),p);
                    added.add(name);
                }
            }
        } catch (IOException e) {
            Collections.reverse(added);
            try {
                for (String name : added) delete(profile.resolve(name));
                for (String name : saved) move(backup.resolve(name),profile.resolve(name));
            } catch (IOException restore) {
                throw new IOException("Ошибка восстановления. Копии файлов в " + backup + "\n" + restore, e);
            }
            throw new IOException("Установка отменена. " + e.getMessage(),e);
        }
        return result + "\nСкачано файлов — " + queue.size() + ". Убрано старых — " + remove.size()
                + (saved.isEmpty() ? "" : "\nРезервная копия в " + backup) + extra;
    }

    static void clean(Path dir) throws IOException {
        if (isDirectory(dir,LinkOption.NOFOLLOW_LINKS)) {
            try (DirectoryStream<Path> files = newDirectoryStream(dir)) {
                for (Path file : files) clean(file);
            }
        }
        delete(dir);
    }

    static void checkWrite(Path dir) throws IOException {
        Path probe = createTempFile(dir, ".whiteout-check-", ".tmp");
        delete(probe);
    }

    static String explain(Exception error) {
        String text = error.getMessage() == null ? error.toString() : error.getMessage();
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof AccessDeniedException)
                return "Нет доступа к файлу или папке.\n" + text
                        + "\nЗакрой Minecraft и TLauncher. Проверь права на чтение и запись по указанному пути.";
            if (cause instanceof FileSystemException && ((FileSystemException)cause).getReason() != null)
                return "Ошибка работы с файлами.\n" + text + "\nЗакрой игру и лаунчер и проверь указанный путь.";
            if (cause instanceof UnknownHostException || cause instanceof ConnectException
                    || cause instanceof SocketTimeoutException)
                return "Не удалось подключиться к серверу. Проверь интернет и повтори запуск.\n" + text;
            if (cause instanceof javax.net.ssl.SSLException)
                return "Ошибка защищённого соединения. Проверь дату и время на компьютере и версию Java.\n" + text;
        }
        return text;
    }

    static String run(String[] args) throws Exception {
        Path root = null, archive = null;
        boolean checkOnly = false;
        for (int i=0;i<args.length;i++) {
            switch (args[i]) {
                case "--game-dir": root = Paths.get(args[++i]); break;
                case "--archive": archive = Paths.get(args[++i]); break;
                case "--cli": break;
                case "--java": return "Java " + System.getProperty("java.version") + " • " + System.getProperty("java.home");
                case "--check": checkOnly = true; break;
                case "--locate": return locate().toString();
                default: throw new IOException("Неизвестный параметр " + args[i]);
            }
        }
        if (root == null) root = locate();
        root = root.toRealPath();
        if (!isDirectory(root.resolve("versions"))) throw new IOException("Нет папки versions в " + root);
        Path profile = root.resolve("versions/WHITEOUT"), work = root.resolve(".whiteout");
        for (Path dir : Arrays.asList(root.resolve("versions"),profile,work,work.resolve("backups"))) {
            if (isSymbolicLink(dir) || (exists(dir) && !dir.toRealPath().startsWith(root)))
                throw new IOException("Проверь путь " + dir);
        }
        status("Проверяю доступ к Minecraft");
        System.out.println(root);
        checkWrite(exists(profile) ? profile : root.resolve("versions"));
        for (String name : Arrays.asList("mods","config","kubejs")) {
            Path dir = profile.resolve(name);
            if (isSymbolicLink(dir) || (exists(dir) && !dir.toRealPath().startsWith(profile)))
                throw new IOException("Проверь путь " + dir);
            if (exists(dir)) checkWrite(dir);
        }
        createDirectories(work);
        try (FileChannel channel = FileChannel.open(work.resolve("update.lock"),StandardOpenOption.CREATE,StandardOpenOption.WRITE);
             FileLock lock = channel.tryLock()) {
            if (lock == null) throw new IOException("Уже идёт обновление WHITEOUT");
            if (checkOnly) {
                checkWrite(work);
                return "WHITEOUT_CHECK_OK • Java запускается, папка Minecraft доступна для записи.";
            }
            status(archive == null ? "Проверяю сборку на GitHub" : "Проверяю локальную сборку");
            InputStream source;
            if (archive != null) source = newInputStream(archive);
            else try { source = open(SOURCE); }
            catch (FileNotFoundException e) {
                if (exists(profile.resolve(STATE)) || !gui || JOptionPane.showConfirmDialog(window,
                        "GitHub вернул 404. Установить стартовую версию из обновлятора?\nМоды будут загружены из интернета.",
                        "WHITEOUT",JOptionPane.YES_NO_OPTION) != JOptionPane.YES_OPTION)
                    throw new IOException("Сборка пока недоступна на GitHub. Файлы профиля не изменены.");
                source = Whiteout.class.getResourceAsStream("/bootstrap.zip");
                if (source == null) throw new IOException("Нет стартового архива.");
            }
            try (InputStream input = source) {
                Path temp = createTempDirectory(work, "update-");
                try {
                    status("Проверяю файлы WHITEOUT");
                    System.out.println(profile);
                    String result = sync(profile,temp,work,input);
                    return result + "\nОткрой TLauncher и выбери WHITEOUT.\n" + profile;
                } finally { clean(temp); }
            }
        }
    }

    public static void main(String[] args) throws Exception {
        gui = !Arrays.asList(args).contains("--cli") && !GraphicsEnvironment.isHeadless();
        if (gui) SwingUtilities.invokeAndWait(() -> {
            window = new JFrame("WHITEOUT • 1.20.1");
            window.setDefaultCloseOperation(JFrame.DO_NOTHING_ON_CLOSE);
            message = new JLabel("Поиск папки Minecraft…", SwingConstants.CENTER);
            window.add(message);
            window.setSize(420,110);
            window.setLocationRelativeTo(null);
            window.setVisible(true);
        });
        String text;
        int code = 0;
        try { text = run(args); }
        catch (Exception e) { code = 1; text = explain(e); e.printStackTrace(); }
        System.out.println(text);
        if (gui) JOptionPane.showMessageDialog(window,text,"WHITEOUT",
                code == 0 ? JOptionPane.INFORMATION_MESSAGE : JOptionPane.ERROR_MESSAGE);
        System.exit(code);
    }
}
