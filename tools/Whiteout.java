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
    static final String OCULUS = "config/oculus.properties";
    static final String LIGHT = "config/whiteout-lite.txt";
    static final String SHADER = "shaderpacks/ComplementaryReimagined_r5.10.1.zip";
    static final String PRESET = "shaderpacks/ComplementaryReimagined_r5.10.1 + EuphoriaPatches_1.11.8.txt";
    // windows.cmd uses UTF-8, but the JVM may choose a different console charset.
    static final PrintWriter OUT = new PrintWriter(new OutputStreamWriter(System.out, UTF_8), true);
    static final PrintWriter ERR = new PrintWriter(new OutputStreamWriter(System.err, UTF_8), true);
    static boolean gui;
    static JFrame window;
    static JLabel message;
    static void status(String text) {
        OUT.println(text);
        if (gui) SwingUtilities.invokeLater(() -> message.setText(text));
    }

    static final Path HOME = Paths.get(System.getProperty("user.home"));
    static final String OS = System.getProperty("os.name");
    static final boolean MAC = OS.startsWith("Mac");
    static final Path DATA = MAC ? HOME.resolve("Library/Application Support") :
            OS.startsWith("Windows") ? Paths.get(System.getenv("APPDATA")) : HOME;
    static final Path SAVED_DIR = (DATA.equals(HOME) ? HOME.resolve(".config") : DATA)
            .resolve("WHITEOUT/game-dir.txt");

    static boolean gameFolder(Path dir) {
        return dir.isAbsolute() && isDirectory(dir.resolve("versions"));
    }

    static boolean freshGame(Path dir) {
        if (!dir.isAbsolute() || dir.getParent() == null || !isDirectory(dir) || isSymbolicLink(dir)
                || exists(dir.resolve("versions")) || exists(dir.resolve(".whiteout"))) return false;
        if (dir.endsWith(".minecraft") || dir.endsWith("minecraft")
                || isRegularFile(dir.resolve("TlauncherProfiles.json"))
                || isRegularFile(dir.resolve("launcher_profiles.json"))) return true;
        try (DirectoryStream<Path> files = newDirectoryStream(dir)) {
            return !files.iterator().hasNext();
        } catch (IOException e) {
            return false;
        }
    }

    static Path locate() {
        if (isRegularFile(SAVED_DIR)) {
            try {
                Path saved = Paths.get(new String(readAllBytes(SAVED_DIR), UTF_8).trim());
                if (gameFolder(saved)) return saved;
            } catch (IOException | InvalidPathException e) {
                ERR.println("Could not read the saved path. " + e);
            }
        }
        Path standard = DATA.resolve(MAC ? "minecraft" : ".minecraft");
        Path fresh = null;
        boolean customPath = false;
        Set<Path> configs = new LinkedHashSet<>();
        for (Path base : Arrays.asList(DATA, HOME)) {
            for (String folder : MAC ? new String[]{"tlauncher", ".tlauncher"} : new String[]{".tlauncher", "tlauncher"})
                configs.add(base.resolve(folder).resolve("tlauncher-2.0.properties"));
        }
        for (Path cfg : configs) {
            if (!isRegularFile(cfg)) continue;
            try {
                String text = new String(readAllBytes(cfg), UTF_8);
                // Some launchers write a literal drive path instead of escaping backslashes.
                String value = null;
                for (String line : text.split("\\r?\\n")) {
                    if (line.matches("minecraft\\.gamedir=[A-Za-z]:\\\\[^\\\\].*")) {
                        value = line.substring(line.indexOf('=') + 1).trim();
                        break;
                    }
                }
                if (value == null) {
                    Properties props = new Properties();
                    props.load(new StringReader(text));
                    value = props.getProperty("minecraft.gamedir", "").trim();
                }
                if (value.isEmpty()) continue;
                Path configured = Paths.get(value).normalize();
                if (gameFolder(configured)) return configured;
                if (!configured.equals(standard)) customPath = true;
                if (fresh == null && freshGame(configured)) fresh = configured;
            } catch (IOException | IllegalArgumentException e) {
                ERR.println("Could not read the path from " + cfg + ". " + e);
            }
        }
        if (gameFolder(standard)) return standard;
        if (fresh != null) return fresh;
        if (freshGame(standard)) return standard;
        // A newly installed Windows launcher may not have created any Minecraft files yet.
        if (OS.startsWith("Windows") && !customPath && !exists(SAVED_DIR) && notExists(standard))
            return standard;
        return null;
    }

    static Path chooseGame() throws Exception {
        if (!gui) throw new IOException("Minecraft folder with versions not found. Start TLauncher once and close it.\n"
                + "Run again and select the Minecraft folder containing versions.");
        FutureTask<Path> choice = new FutureTask<>(() -> {
            JFileChooser chooser = new JFileChooser(HOME.toFile());
            chooser.setDialogTitle("Select the Minecraft folder containing versions");
            chooser.setFileSelectionMode(JFileChooser.DIRECTORIES_ONLY);
            if (chooser.showOpenDialog(window) != JFileChooser.APPROVE_OPTION) return null;
            Path dir = chooser.getSelectedFile().toPath();
            return dir.endsWith("versions") ? dir.getParent() : dir;
        });
        SwingUtilities.invokeLater(choice);
        Path dir = choice.get();
        if (dir == null) throw new IOException("Folder selection cancelled.");
        return dir;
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
            if ((limit -= n) < 0) throw new IOException("File exceeds expected size");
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
            throw new IOException("Unknown source " + url);
        long bytes = Long.parseLong(row[1]);
        if (bytes <= 0 || bytes > 512L*1024*1024) throw new IOException("Invalid size for " + row[0]);
        for (int attempt = 1; ; attempt++) {
            try {
                try (InputStream in = open(url); OutputStream out = newOutputStream(to)) {
                    copyLimited(in, out, bytes);
                }
                if (size(to) != bytes || !sha(to).equals(row[2])) throw new IOException("SHA-256 mismatch");
                return;
            } catch (IOException e) {
                if (attempt == 2 || Thread.currentThread().isInterrupted())
                    throw new IOException(row[0] + " - " + e.getMessage(), e);
            }
        }
    }

    // Only pack files can become installation targets. Never extract arbitrary ZIP paths.
    static void checkName(String name) throws IOException {
        boolean allowed = name.matches("shaderpacks/ComplementaryReimagined_r[0-9.]+(?:\\.zip| \\+ EuphoriaPatches_[0-9.]+\\.txt)")
                || name.matches("mods/[^/]+\\.jar|WHITEOUT\\.(json|jar)|TLauncherAdditional\\.json|options\\.txt")
                || name.matches("defaultconfigs/(dynamictrees|tinyinv|restrictedpickup|roomclimate|sophisticatedbackpacks)-server\\.toml")
                || name.matches("kubejs/data/whiteout/structures/(trail_camp|trapper_hut|supply_cache|fisher_camp)\\.nbt")
                || name.matches("kubejs/assets/kubejs/textures/(item|block|role)/[a-z0-9_]+\\.png")
                || name.matches("kubejs/assets/kubejs/(models/(block|item)|blockstates)/[a-z0-9_]+\\.json")
                || name.equals("kubejs/assets/minecraft/blockstates/furnace.json")
                || name.equals("kubejs/assets/cold_sweat/blockstates/smokestack.json")
                || name.equals("kubejs/assets/capshield/models/mesh/shield.mesh.json")
                || name.matches("kubejs/assets/capshield/textures/(item|entity)/[a-z0-9_]+\\.png")
                || name.equals(RIFLE_PACK) || name.equals("tacz/tacz-pre.toml")
                || name.matches("config/.+\\.(toml|json|yaml|properties|txt)|kubejs/(data/.+\\.json|(?:startup_scripts|server_scripts|client_scripts)/.+\\.js)");
        if (!allowed || name.matches(".*[\\\\:*?\"<>|\\p{Cntrl}].*")) throw new IOException("Invalid path " + name);
        for (String part : name.split("/")) {
            if (part.isEmpty() || part.endsWith(".") || part.endsWith(" ") ||
                    part.matches("(?i)(con|prn|aux|nul|com[0-9]|lpt[0-9])(\\..*)?"))
                throw new IOException("Invalid name " + name);
        }
    }
    static Path target(Path base, String name) throws IOException {
        Path path = base;
        for (String part : name.split("/")) {
            path = path.resolve(part);
            if (isSymbolicLink(path) || (exists(path) && !path.toRealPath().startsWith(base)))
                throw new IOException("Link outside the profile " + path);
        }
        if (exists(path) && !isRegularFile(path)) throw new IOException("Expected a file at " + path);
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
                boolean list = name.equals("downloads.tsv") || name.equals("legacy.tsv") || name.equals("graphics.tsv");
                if (!list) {
                    checkName(name);
                    if (name.endsWith(".jar") || name.endsWith(".zip") || name.equals(LIGHT))
                        throw new IOException("Invalid archive entry " + name);
                }
                Path file = stage.resolve(name);
                createDirectories(file.getParent());
                try (OutputStream out = newOutputStream(file, StandardOpenOption.CREATE_NEW)) {
                    copyLimited(zip, out, remaining);
                }
                remaining -= size(file);
                if (!list && wanted.put(name, sha(file)) != null) throw new IOException("Duplicate entry " + name);
            }
        }
        return wanted;
    }

    static Map<String,String> previous(Path file) throws IOException {
        Map<String,String> result = new LinkedHashMap<>();
        if (exists(file)) for (String line : readAllLines(file, UTF_8)) {
            String[] fields = line.split("\t");
            if (fields.length != 2 || !fields[1].matches("[0-9a-f]{64}"))
                throw new IOException("Corrupt list " + file);
            checkName(fields[0]);
            result.put(fields[0], fields[1]);
        }
        return result;
    }

    static boolean personal(String name) {
        return name.equals(OCULUS) || (name.startsWith("shaderpacks/") && name.endsWith(".txt"))
                || name.equals("options.txt") || name.equals("config/jade/jade.json")
                || name.equals("config/walkietalkies-client.properties")
                || name.endsWith("/client.toml") || name.endsWith("-client.toml");
    }

    // Change previous defaults once, keeping custom key bindings, tuner presets and later edits.
    static String migrateSettings(String name, String settings) {
        switch (name) {
            case "config/exhausted-client.toml":
                return settings.replaceFirst("(?m)^(\\h*allowBreathAnimation\\h*=\\h*)true\\b", "$1false");
            case "config/firstaid-client.toml":
                return settings.replaceFirst("(?m)^(\\h*vanillaHealthBarMode\\h*=\\h*)\"HIDE\"", "$1\"NORMAL\"");
            case "config/coldsweat/client.toml":
                return settings.replaceFirst("(?m)^([ \\t]*Celsius[ \\t]*=[ \\t]*)false\\b", "$1true");
            case "config/walkietalkies-client.properties":
                return settings.replaceFirst("(?m)^hud=top_left$", "hud=top_right")
                        .replaceFirst("(?m)^microphone=hand$", "microphone=key");
            case "config/map_atlases-client.toml":
                return settings.replaceFirst("(?m)(^\\[minimap\\][^\\[]*?\\benabled *= *)true\\b", "$1false")
                        .replaceAll("(?m)^(\\h*(coordinate_text|biome_text|draw_coordinates|draw_coordinates_pin) *= *)true\\b", "$1false");
            default:
                return settings;
        }
    }

    // Only migrate known stock values. Keep explicit unbindings, modifiers,
    // unrelated options and the original line endings, including on Windows.
    static String migrateOptions(String settings, Path defaults) throws IOException {
        Properties stock = new Properties();
        try (InputStream rows = Whiteout.class.getResourceAsStream("/previous-options.txt")) {
            stock.load(rows);
        }
        Map<String,String> current = new HashMap<>();
        for (String line : settings.split("\r?\n")) {
            int split = line.indexOf(':');
            if (split > 0) current.put(line.substring(0, split), line.substring(split + 1));
        }
        // Free old assignments first (e.g. Z on backpacks, I on InControl).
        Set<String> occupied = new HashSet<>();
        current.forEach((name, value) -> {
            if (name.startsWith("key_") && !value.equals(stock.getProperty(name))) occupied.add(value);
        });
        String eol = settings.contains("\r\n") ? "\r\n" : "\n";
        for (String line : readAllLines(defaults, UTF_8)) {
            int split = line.indexOf(':');
            if (split < 1) continue;
            String name = line.substring(0, split), value = line.substring(split + 1);
            if (!stock.containsKey(name) && !name.equals("key_key.push_to_talk")) continue;
            String was = current.get(name);
            if (was != null && !was.equals(stock.get(name))) continue;
            if (name.startsWith("key_") && !value.equals("key.keyboard.unknown") && occupied.contains(value))
                value = "key.keyboard.unknown";
            String next = name + ":" + value;
            if (was == null) settings += (settings.endsWith("\n") ? "" : eol) + next + eol;
            else settings = settings.replaceAll("(?m)^" + java.util.regex.Pattern.quote(name + ":" + was) + "$", next);
        }
        return settings;
    }

    static void readDownloads(Path list, Map<String,String[]> downloads) throws IOException {
        for (String line : readAllLines(list, UTF_8)) {
            String[] r = line.split("\t");
            checkName(r[0]);
            if (r.length != 4 || !(r[0].endsWith(".jar") || r[0].equals(SHADER))
                    || !r[2].matches("[0-9a-f]{64}") || downloads.put(r[0],r) != null)
                throw new IOException("Error in " + list.getFileName() + " at " + r[0]);
        }
    }

    static final String TACZ = "mods/tacz-forge-1.20.1-1.2.0-hotfix2.jar";
    static final String RIFLE_PACK = "tacz/whiteout-springfield.zip";

    // Read only the single rifle and its dependencies from the verified TaCZ download.
    static void riflePack(Path jar, Path pack, Path icons) throws IOException {
        String prefix = "assets/tacz/custom/tacz_default_gun/";
        boolean gun = false, ammo = false;
        try (ZipFile source = new ZipFile(jar.toFile());
             ZipOutputStream out = new ZipOutputStream(newOutputStream(pack))) {
            for (ZipEntry file : Collections.list(source.entries())) {
                if (file.isDirectory() || !file.getName().startsWith(prefix)) continue;
                String name = file.getName().substring(prefix.length());
                if (name.contains("..") || !name.matches("[a-zA-Z0-9_./-]+")) continue;
                if (!(name.equals("gunpack.meta.json") || name.equals("assets/tacz/gunpack_info.json")
                        || name.matches("data/tacz/(index|data)/(guns/springfield1873(_data)?|ammo/45_70)[.]json")
                        || name.matches("assets/tacz/(animations|geo_models|textures|tacz_sounds|display)/.*(springfield1873|45_70|50ae_shell).*")
                        || name.matches("assets/tacz/(lang/(ru_ru|en_us)[.]json|tacz_sounds/[^/]+|scripts/default_state_machine.*|player_animator/rifle_default.*|ads_presets/renew.*|(textures/(flash|particle)|particle_definitions)/.*)"))) continue;
                gun |= name.equals("data/tacz/index/guns/springfield1873.json");
                ammo |= name.equals("data/tacz/index/ammo/45_70.json");
                ZipEntry entry = new ZipEntry(name);
                entry.setTime(1577836800000L);
                out.putNextEntry(entry);
                if (name.equals("assets/tacz/textures/gun/slot/springfield1873_slot.png")) {
                    Files.copy(icons.resolve("springfield.png"), out);
                } else if (name.equals("assets/tacz/textures/ammo/slot/45_70.png")) {
                    Files.copy(icons.resolve("cartridges.png"), out);
                } else try (InputStream in = source.getInputStream(file)) {
                    if (name.equals("assets/tacz/display/guns/springfield1873_display.json")) {
                        // Only the third-person model. Keep the original sights and animations.
                        ByteArrayOutputStream display = new ByteArrayOutputStream();
                        copyLimited(in, display, 128 * 1024);
                        String text = new String(display.toByteArray(), UTF_8)
                                .replace("\"thirdperson\": [0.6, 0.6, 0.6]", "\"thirdperson\": [1.05, 0.93, 0.45]")
                                .replaceFirst("(?s)\"hotbar_show\": \\{.*?\\}\\s*\\}", "\"hotbar_show\": {}");
                        out.write(text.getBytes(UTF_8));
                    } else copyLimited(in, out, 8L * 1024 * 1024);
                }
                out.closeEntry();
            }
        }
        if (!gun || !ammo) throw new IOException("Missing Springfield in TaCZ");
    }

    static String sync(Path profile, Path temp, Path work, InputStream source, Boolean shaders) throws Exception {
        Path stage = createDirectory(temp.resolve("new"));
        Map<String,String> wanted = unpack(source, stage);
        String slots = "mods/whiteout-slots.jar";
        createDirectories(stage.resolve("mods"));
        try (InputStream bundled = Whiteout.class.getResourceAsStream("/whiteout-slots.jar")) {
            Files.copy(bundled, stage.resolve(slots));
        }
        wanted.put(slots, sha(stage.resolve(slots)));
        Path state = target(profile, STATE);
        Map<String,String> old = previous(state);
        if (!exists(state)) old.putAll(previous(stage.resolve("legacy.tsv")));

        Map<String,String[]> downloads = new LinkedHashMap<>();
        readDownloads(stage.resolve("downloads.tsv"), downloads);
        if (!downloads.containsKey("WHITEOUT.jar") || downloads.containsKey(SHADER) || downloads.size() < 2
                || !wanted.keySet().containsAll(Arrays.asList("WHITEOUT.json","TLauncherAdditional.json")))
            throw new IOException("Incomplete modpack");

        Map<String,String[]> graphics = new LinkedHashMap<>();
        readDownloads(stage.resolve("graphics.tsv"), graphics);
        if (graphics.size() != 3 || !graphics.containsKey(SHADER)
                || graphics.keySet().stream().noneMatch(n -> n.startsWith("mods/oculus-"))
                || graphics.keySet().stream().noneMatch(n -> n.startsWith("mods/EuphoriaPatcher-"))
                || !Collections.disjoint(graphics.keySet(), downloads.keySet())
                || !wanted.containsKey(OCULUS) || !wanted.containsKey(PRESET))
            throw new IOException("Incomplete WHITEOUT graphics package");
        boolean light = shaders == null ? old.containsKey(LIGHT) : !shaders;
        if (light) {
            // The marker is committed and rolled back together with the managed files.
            wanted.put(LIGHT, sha(write(stage.resolve(LIGHT), "no-shaders\n".getBytes(UTF_8))));
            wanted.remove(OCULUS);
            wanted.remove(PRESET);
            for (String[] row : graphics.values()) {
                Path p = target(profile, row[0]);
                if (!exists(p)) continue;
                if (!sha(p).equals(row[2]))
                    throw new IOException("Modified graphics file. Move it out of the profile and try again. " + p);
                old.put(row[0], row[2]);
            }
        } else {
            downloads.putAll(graphics);
        }
        for (String[] row : downloads.values()) {
            if (wanted.put(row[0],row[2]) != null) throw new IOException("Duplicate entry " + row[0]);
        }
        List<String> replace = new ArrayList<>(), remove = new ArrayList<>(), next = new ArrayList<>();
        List<String[]> queue = new ArrayList<>();
        for (String name : wanted.keySet()) {
            Path installed = target(profile, name);
            next.add(name + "\t" + wanted.get(name));
            if (name.equals(OCULUS) && Boolean.TRUE.equals(shaders) && exists(installed)) {
                // Only an explicit switch back to Mist may change the selected shader.
                Properties current = new Properties(), defaults = new Properties();
                try (InputStream in = newInputStream(installed)) { current.load(in); }
                try (InputStream in = newInputStream(stage.resolve(name))) { defaults.load(in); }
                if (!current.entrySet().containsAll(defaults.entrySet())) {
                    current.putAll(defaults);
                    try (OutputStream out = newOutputStream(stage.resolve(name))) { current.store(out, null); }
                    replace.add(name);
                }
                continue;
            }
            boolean options = name.equals("options.txt");
            boolean cold = name.equals("config/coldsweat/client.toml");
            if (personal(name) && exists(installed) && (!old.containsKey(name) ||
                    ((options || cold) && !wanted.get(name).equals(old.get(name))))) {
                String settings = new String(readAllBytes(installed), UTF_8);
                String migrated = settings;
                if (options) migrated = migrateOptions(settings, stage.resolve(name));
                else if (!old.containsKey(name)) migrated = migrateSettings(name, settings);
                if (cold) migrated = migrated.replaceAll(
                        "(?m)^(\\h*\"(?:Shiver Intensity|Heatstroke Sway Amount)\"\\h*=\\h*)1\\.0(\\h*(?:#.*)?)$", "$10.0$2");
                if (!settings.equals(migrated)) {
                    write(stage.resolve(name), migrated.getBytes(UTF_8));
                    replace.add(name);
                }
                continue;
            }
            if (exists(installed) && (personal(name) || sha(installed).equals(wanted.get(name)))) continue;
            replace.add(name);
            if (downloads.containsKey(name)) queue.add(downloads.get(name));
        }
        for (String name : old.keySet()) {
            if (personal(name) || wanted.containsKey(name) || (name.equals(RIFLE_PACK) && downloads.containsKey(TACZ))) continue;
            Path p = target(profile,name);
            if (exists(p) && sha(p).equals(old.get(name))) remove.add(name);
        }
        long bytes = 0;
        for (String[] row : queue) bytes = Math.addExact(bytes, Long.parseLong(row[1]));
        long free = getFileStore(stage).getUsableSpace();
        if (free < bytes) throw new IOException("Not enough disk space. Required " +
                ((bytes+1048575)/1048576) + " MB, available " + (free/1048576) + " MB.");
        String extra = "";
        if (isDirectory(profile.resolve("mods"))) {
            try (DirectoryStream<Path> mods = newDirectoryStream(profile.resolve("mods"),"*.jar")) {
                for (Path jar : mods) {
                    String name = "mods/" + jar.getFileName();
                    if (!wanted.containsKey(name) && !remove.contains(name))
                        extra += "\nKept personal mod - " + jar.getFileName();
                }
            }
        }

        // All workers must finish before modifying the profile or cleaning up staging.
        if (!light) createDirectories(stage.resolve("shaderpacks"));
        ExecutorService pool = Executors.newFixedThreadPool(5);
        try {
            CompletionService<String> results = new ExecutorCompletionService<>(pool);
            for (String[] r : queue) results.submit(() -> {
                download(stage.resolve(r[0]),r);
                return r[0];
            });
            for (int i=0; i<queue.size(); i++) {
                status("Downloading files  " + i + " / " + queue.size());
                OUT.println(results.take().get());
            }
        } catch (ExecutionException e) {
            String cause = e.getCause().getMessage();
            boolean optional = graphics.keySet().stream().anyMatch(n -> cause != null && cause.startsWith(n));
            throw new IOException("Download interrupted. " + cause + (optional
                    ? "\nTo install without shaders, run Update.cmd --no-shaders." : ""),e);
        } finally {
            pool.shutdownNow();
            pool.awaitTermination(5, TimeUnit.MINUTES);
        }
        if (downloads.containsKey(TACZ)) {
            Path pack = stage.resolve(RIFLE_PACK);
            createDirectories(pack.getParent());
            riflePack(replace.contains(TACZ) ? stage.resolve(TACZ) : target(profile, TACZ), pack, stage.resolve("kubejs/assets/kubejs/textures/item"));
            Path current = target(profile, RIFLE_PACK);
            String hash = sha(pack);
            next.add(RIFLE_PACK + "\t" + hash);
            if (!exists(current) || !hash.equals(sha(current))) replace.add(RIFLE_PACK);
        }
        if (!exists(state) || !readAllLines(state,UTF_8).equals(next)) {
            write(stage.resolve(STATE),next,UTF_8);
            replace.add(STATE);
        }
        long mods = wanted.keySet().stream().filter(n -> n.startsWith("mods/")).count();
        String result = "WHITEOUT - Mods in pack - " + mods
                + (light ? "\nShaders disabled." : "\nMist graphics installed. Your shader choice is saved in game.");
        if (remove.stream().anyMatch(name -> name.matches("mods/(handcrafted|decorative_blocks|mcw-(bridges|doors|roofs|trapdoors))-.*"))) {
            result += "\nFurniture and decorative building mods were retired.\n"
                    + "Back up old worlds BEFORE opening them. Missing blocks and items may disappear.\n"
                    + "To keep those builds, use the previous pack in a separate profile.";
        }
        if (replace.isEmpty() && remove.isEmpty()) return result + "\nAlready up to date." + extra;
        status("Installing WHITEOUT");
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
                throw new IOException("Restore failed. Backups in " + backup + "\n" + restore, e);
            }
            throw new IOException("Installation cancelled. " + e.getMessage(),e);
        }
        return result + "\nDownloaded files - " + queue.size() + ". Removed old files - " + remove.size()
                + (saved.isEmpty() ? "" : "\nBackup in " + backup) + extra;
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
                return "Access denied to file or folder.\n" + text
                        + "\nClose Minecraft and TLauncher. Check read and write permissions for the path above.";
            if (cause instanceof FileSystemException && ((FileSystemException)cause).getReason() != null)
                return "File error.\n" + text + "\nClose the game and launcher and check the path above.";
            if (cause instanceof UnknownHostException || cause instanceof ConnectException
                    || cause instanceof SocketTimeoutException)
                return "Could not reach the server. Check your internet connection and try again.\n" + text;
            if (cause instanceof javax.net.ssl.SSLException)
                return "Secure connection failed. Check your system clock and Java version.\n" + text;
        }
        return text;
    }

    static String run(String[] args) throws Exception {
        Path root = null, archive = null;
        Boolean shaders = null;
        boolean checkOnly = false, locateOnly = false;
        for (int i=0;i<args.length;i++) {
            switch (args[i]) {
                case "--game-dir": root = Paths.get(args[++i]); break;
                case "--archive": archive = Paths.get(args[++i]); break;
                case "--cli": break;
                case "--no-shaders": shaders = false; break;
                case "--shaders": shaders = true; break;
                case "--java": return "Java " + System.getProperty("java.version") + " - " + System.getProperty("java.home");
                case "--check": checkOnly = true; break;
                case "--locate": locateOnly = true; break;
                default: throw new IOException("Unknown option " + args[i]);
            }
        }
        if (root == null) {
            root = locate();
            if (root != null && !gameFolder(root) && !locateOnly) {
                status("Preparing the Minecraft folder for first launch");
                createDirectories(root.resolve("versions"));
            }
        }
        boolean manual = root == null;
        if (manual) root = chooseGame();
        if (locateOnly) return root.toString();
        root = root.toRealPath();
        if (!isDirectory(root.resolve("versions"))) throw new IOException("Missing versions folder in " + root);
        Path profile = root.resolve("versions/WHITEOUT"), work = root.resolve(".whiteout");
        for (Path dir : Arrays.asList(root.resolve("versions"),profile,work,work.resolve("backups"))) {
            if (isSymbolicLink(dir) || (exists(dir) && !dir.toRealPath().startsWith(root)))
                throw new IOException("Check the path " + dir);
        }
        status("Checking Minecraft folder access");
        OUT.println(root);
        checkWrite(exists(profile) ? profile : root.resolve("versions"));
        for (String name : Arrays.asList("mods","config","defaultconfigs","kubejs","tacz","shaderpacks")) {
            Path dir = profile.resolve(name);
            if (isSymbolicLink(dir) || (exists(dir) && !dir.toRealPath().startsWith(profile)))
                throw new IOException("Check the path " + dir);
            if (exists(dir)) checkWrite(dir);
        }
        createDirectories(work);
        try (FileChannel channel = FileChannel.open(work.resolve("update.lock"),StandardOpenOption.CREATE,StandardOpenOption.WRITE);
             FileLock lock = channel.tryLock()) {
            if (lock == null) throw new IOException("A WHITEOUT update is already running");
            if (manual) {
                try {
                    createDirectories(SAVED_DIR.getParent());
                    write(SAVED_DIR, root.toString().getBytes(UTF_8), StandardOpenOption.CREATE,
                            StandardOpenOption.TRUNCATE_EXISTING, LinkOption.NOFOLLOW_LINKS);
                } catch (IOException e) {
                    status("Could not save the folder path. " + e.getMessage());
                }
            }
            if (checkOnly) {
                checkWrite(work);
                return "WHITEOUT_CHECK_OK - Java works and the Minecraft folder is writable.";
            }
            status(archive == null ? "Checking the modpack on GitHub" : "Checking the local modpack");
            InputStream source;
            if (archive != null) source = newInputStream(archive);
            else try { source = open(SOURCE); }
            catch (FileNotFoundException e) {
                if (exists(profile.resolve(STATE)) || !gui || JOptionPane.showConfirmDialog(window,
                        "GitHub returned 404. Install the bundled version?\nMods will be downloaded from the internet.",
                        "WHITEOUT",JOptionPane.YES_NO_OPTION) != JOptionPane.YES_OPTION)
                    throw new IOException("Modpack unavailable on GitHub. No profile files changed.");
                source = Whiteout.class.getResourceAsStream("/bootstrap.zip");
                if (source == null) throw new IOException("Bundled archive missing.");
            }
            try (InputStream input = source) {
                Path temp = createTempDirectory(work, "update-");
                try {
                    status("Checking WHITEOUT files");
                    OUT.println(profile);
                    String result = sync(profile,temp,work,input,shaders);
                    return result + "\nOpen TLauncher and select WHITEOUT.\n" + profile;
                } finally { clean(temp); }
            }
        }
    }

    public static void main(String[] args) throws Exception {
        gui = !Arrays.asList(args).contains("--cli") && !GraphicsEnvironment.isHeadless();
        if (gui) SwingUtilities.invokeAndWait(() -> {
            window = new JFrame("WHITEOUT - 1.20.1");
            window.setDefaultCloseOperation(JFrame.DO_NOTHING_ON_CLOSE);
            message = new JLabel("Looking for the Minecraft folder...", SwingConstants.CENTER);
            window.add(message);
            window.setSize(420,110);
            window.setLocationRelativeTo(null);
            window.setVisible(true);
        });
        String text;
        int code = 0;
        try { text = run(args); }
        catch (Exception e) { code = 1; text = explain(e); e.printStackTrace(ERR); }
        OUT.println(text);
        if (gui) JOptionPane.showMessageDialog(window,text,"WHITEOUT",
                code == 0 ? JOptionPane.INFORMATION_MESSAGE : JOptionPane.ERROR_MESSAGE);
        System.exit(code);
    }
}
